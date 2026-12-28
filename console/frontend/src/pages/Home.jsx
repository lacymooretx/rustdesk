import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Download, LogIn, ShieldAlert } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'

// Button and menu names below match the labels in the client. Check them after a client upgrade.
const GUIDES = [
  {
    id: 'install',
    title: 'Install it',
    intro: 'Both computers need Aspendora Remote: yours and the one you want to reach.',
    steps: [
      <>
        <Link to="/download" className="font-medium text-indigo-700 underline">Download</Link> the
        version for your computer and open it.
      </>,
      <>
        <b>Windows:</b> it runs straight away. Click <b>Install</b> in the left panel as well.
        Without it, the other person can’t click Windows “allow this app to make changes” prompts.
      </>,
      <>
        <b>Mac:</b> drag the app to Applications and open it from there. To let others see and
        control the Mac, click <b>Configure</b> in the left panel and turn on each permission it
        asks for: Screen Recording, Accessibility and Input Monitoring.
      </>,
      <>
        Look for <b>Ready</b> at the bottom of the window. If it isn’t there, check your internet
        connection.
      </>,
    ],
  },
  {
    id: 'share',
    title: 'Let someone connect to you',
    intro: 'For when a person you know and trust is going to help you.',
    steps: [
      <>
        Open the app. Under <b>Your Desktop</b> you’ll see your <b>ID</b> and a{' '}
        <b>One-time password</b>.
      </>,
      <>
        Give them the ID. Then either give them the password too, or wait for their request to
        appear and click <b>Accept</b>. Accept only if you recognize the person.
      </>,
      <>
        A small window stays open while they’re connected. Click its icons to turn things off, such
        as keyboard and mouse, clipboard or file copying.
      </>,
      <>
        Click <b>Disconnect</b> in that window to end the session at any time. Then click the
        refresh icon next to the one-time password, so the old one stops working.
      </>,
    ],
  },
  {
    id: 'connect',
    title: 'Connect to another computer',
    intro: 'Ask the other person to open the app and read you their ID.',
    steps: [
      <>
        Type their ID under <b>Control Remote Desktop</b> and click <b>Connect</b>.
      </>,
      <>Enter the password they gave you, or wait for them to click <b>Accept</b>.</>,
      <>
        Their screen opens in a new window. The toolbar at the top has the controls:{' '}
        <b>Control actions</b> (including Ctrl + Alt + Del), <b>Display settings</b> and chat.
      </>,
      <>
        To move files instead, click the arrow beside <b>Connect</b> and choose{' '}
        <b>Transfer file</b>.
      </>,
      <>Close the window when you’re finished.</>,
    ],
  },
  {
    id: 'unattended',
    title: 'Reach your own computer when nobody is there',
    intro: 'Only do this on a computer you own or manage.',
    steps: [
      <>
        On that computer, make sure the app is installed. On a Mac, also click <b>Install</b> in the
        left panel when it offers to start on boot.
      </>,
      <>
        Open <b>Settings</b>, then <b>Security</b>, and click <b>Unlock security settings</b>.
      </>,
      <>
        Under <b>Password</b>, choose <b>Use permanent password</b> and set a long password you
        don’t use anywhere else. Anyone who has it and your ID can get in.
      </>,
      <>
        On the same page, turn on <b>Enable two-factor authentication</b> for extra protection.
      </>,
      <>
        Write down the ID, and keep the computer awake. It can’t be reached while it’s asleep or
        off.
      </>,
    ],
  },
]

export default function Home() {
  const { user } = useAuth()
  const { hash } = useLocation()

  useEffect(() => {
    const previous = document.title
    document.title = 'Aspendora Remote'
    return () => { document.title = previous }
  }, [])

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <div className="min-h-screen bg-slate-50 text-slate-700">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <span className="flex items-center gap-2.5 font-semibold text-slate-900">
            <img src="/icon-192.png" alt="" className="h-8 w-8 rounded-lg" />
            Aspendora Remote
          </span>
          <Link
            to={user ? '/dashboard' : '/login'}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            <LogIn className="h-4 w-4" />
            {user ? 'Open console' : 'Log in'}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-16">
        <section className="py-12">
          <h1 className="max-w-xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            See and control another computer over the internet
          </h1>
          <p className="mt-4 max-w-xl text-base">
            A free remote desktop app for Windows, Mac and Linux, offered as a courtesy by Aspendora
            Technologies. You don’t need an account to use it.
          </p>
          <Link
            to="/download"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
          >
            <Download className="h-4 w-4" />
            Download the app
          </Link>
        </section>

        <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>
            <b>Did someone call, text or pop up a message telling you to install this?</b> Stop and
            hang up. Scammers use apps like this one to steal money. Never share your ID and
            password with anyone who contacted you first.
          </p>
        </div>

        <h2 className="mt-12 text-xl font-bold text-slate-900">How to use the app</h2>
        <nav aria-label="Instructions" className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
          {GUIDES.map((guide) => (
            <Link key={guide.id} to={`#${guide.id}`} className="text-indigo-700 underline">
              {guide.title}
            </Link>
          ))}
        </nav>

        {GUIDES.map((guide) => (
          <section
            key={guide.id}
            id={guide.id}
            className="mt-6 scroll-mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h3 className="text-lg font-semibold text-slate-900">{guide.title}</h3>
            <p className="mt-1 text-sm text-slate-600">{guide.intro}</p>
            <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed marker:font-semibold marker:text-slate-500">
              {guide.steps.map((step, i) => (
                <li key={i} className="pl-1.5">{step}</li>
              ))}
            </ol>
          </section>
        ))}

        <section id="disclaimer" className="mt-12 scroll-mt-6 border-t border-slate-200 pt-8 text-sm leading-relaxed">
          <h2 className="text-xl font-bold text-slate-900">Disclaimer</h2>
          <div className="mt-3 space-y-3">
            <p>
              Aspendora Remote and the servers behind it are provided free of charge, “as is” and “as
              available”, with no warranty of any kind, express or implied. We don’t promise that
              they will work, be secure, be available or suit your purpose, and we don’t promise
              support. We may change or shut them down at any time without notice.
            </p>
            <p>
              <b>You use them entirely at your own risk.</b> To the fullest extent the law allows,
              Aspendora Technologies, LLC and its owners, employees and contractors are not
              responsible or liable for any loss or damage of any kind connected with their use. That
              includes lost or exposed data, unauthorized access, fraud, downtime, lost income,
              damage to equipment, and anything another user does.
            </p>
            <p>
              You are responsible for who you let into your computer, for keeping your passwords
              safe, and for following the law. Connect only to computers you own or have permission
              to use. By downloading or using the app, you accept these terms. If you don’t accept
              them, don’t use it.
            </p>
          </div>

          <h3 className="mt-6 font-semibold text-slate-900">What our server receives</h3>
          <p className="mt-1.5">
            While the app is running it sends us your ID, app version, IP address, computer name,
            signed-in user name, operating system, processor and memory size. Our staff can see this. We don’t store what’s on your screen, what you type or the files you transfer.
          </p>

          <p className="mt-6 text-xs text-slate-500">
            Based on{' '}
            <a href="https://github.com/rustdesk/rustdesk" className="underline">RustDesk</a>, open
            source software under the AGPL-3.0 license. This version is modified by Aspendora
            Technologies and is not affiliated with or endorsed by RustDesk.{' '}
            <a href="https://github.com/lacymooretx/rustdesk" className="underline">Source code</a>
          </p>
        </section>
      </main>
    </div>
  )
}
