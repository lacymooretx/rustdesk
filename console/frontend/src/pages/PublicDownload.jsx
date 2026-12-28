import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import api from '../services/api'

function detectPlatform() {
  const ua = navigator.userAgent
  if (/iPhone|iPad|Android/i.test(ua)) return null
  if (/Windows/i.test(ua)) return 'Windows'
  if (/Macintosh|Mac OS X/i.test(ua)) return 'macOS'
  if (/Linux/i.test(ua)) return 'Linux'
  return null
}

const ORDER = ['Windows', 'macOS', 'Linux']

const HINTS = {
  Windows: 'Not sure which? Choose the EXE.',
  macOS: 'Not sure which? Open the Apple menu and choose About This Mac. M1 or later is Apple Silicon.',
}

const label = (platform, file) => (platform === 'macOS' ? `Mac with ${file.arch}` : file.kind)

// EXE first: it is the one most people should pick
const sortFiles = (files) =>
  [...files].sort((a, b) => b.filename.endsWith('.exe') - a.filename.endsWith('.exe'))

export default function PublicDownload() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['downloads'],
    queryFn: async () => (await api.get('/update/downloads')).data,
  })

  useEffect(() => {
    const previous = document.title
    document.title = 'Download Aspendora Remote'
    return () => { document.title = previous }
  }, [])

  const mine = detectPlatform()
  const groups = [...(data?.groups ?? [])].sort(
    (a, b) =>
      (b.platform === mine) - (a.platform === mine) ||
      ORDER.indexOf(a.platform) - ORDER.indexOf(b.platform)
  )

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="text-center">
          <img src="/icon-192.png" alt="" className="mx-auto mb-4 h-16 w-16 rounded-2xl" />
          <h1 className="text-2xl font-bold text-slate-900">Download Aspendora Remote</h1>
          <p className="mt-2 text-sm text-slate-600">
            See and control another computer over the internet.{' '}
            <Link to="/#install" className="text-indigo-700 underline">How to use it</Link>
          </p>
          {data?.version && <p className="mt-1 text-xs text-slate-500">Version {data.version}</p>}
        </header>

        {isLoading && <p className="text-center text-sm text-slate-500">Loading downloads…</p>}

        {(isError || (data && groups.length === 0)) && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
            The downloads can’t be loaded right now. Please try again in a few minutes.
          </p>
        )}

        {groups.map((group) => (
          <section
            key={group.platform}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="border-b border-slate-100 px-5 py-3">
              <h2 className="text-sm font-semibold text-slate-900">
                {group.platform === 'macOS' ? 'Mac' : group.platform}
                {group.platform === mine && (
                  <span className="ml-2 font-normal text-slate-500">(this computer)</span>
                )}
              </h2>
              {HINTS[group.platform] && (
                <p className="mt-0.5 text-xs text-slate-500">{HINTS[group.platform]}</p>
              )}
            </div>
            <ul className="divide-y divide-slate-100">
              {sortFiles(group.files).map((file) => (
                <li key={file.filename} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{label(group.platform, file)}</p>
                    <p className="text-xs text-slate-500">
                      {group.platform === 'Linux' && `${file.arch} · `}
                      {(file.size / 1024 / 1024).toFixed(0)} MB
                    </p>
                  </div>
                  <a
                    href={file.url}
                    aria-label={`Download for ${group.platform}: ${label(group.platform, file)} ${file.arch}`}
                    className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
                  >
                    <Download className="h-4 w-4" />
                    Download
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <p className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          Did someone you weren’t expecting ask you to install this? Don’t. Never share your ID and
          password with anyone who contacted you first.
        </p>

        <p className="text-center text-xs text-slate-500">
          Free, with no warranty or support. Use it at your own risk. By downloading, you accept the{' '}
          <Link to="/#disclaimer" className="underline">disclaimer</Link>.
        </p>
      </div>
    </main>
  )
}
