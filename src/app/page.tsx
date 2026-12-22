import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowRight, Heart, Images, Mail, MessageCircle, QrCode, Sparkles } from "lucide-react";
import { getAccessState } from "@/lib/access";
import { WelcomeSupport } from "@/components/welcome-support";
import styles from "./home.module.css";

const title = "Loveline | Private Messaging App for Couples";
const description = "Text your partner, share photos and memories, and leave Open When letters in your own space for two. Invite your partner to join you on Loveline.";
const homepage = "https://www.loveline.space/";
// Unconfirmed promotional claims must stay out of production.
const reviewPreview = process.env.VERCEL_ENV !== "production";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  openGraph: { type: "website", siteName: "Loveline", title, description, url: homepage },
  twitter: { card: "summary", title, description },
  robots: { index: true, follow: true },
  alternates: { canonical: homepage },
};

const features = [
  { icon: MessageCircle, title: "Private chats", description: "Send a good morning, a voice note, or a photo from your day in a chat for just the two of you." },
  { icon: Images, title: "Shared memories", description: "Save favorite moments in Our Space so you can find them again." },
  { icon: Mail, title: "Open When letters", description: "Write a note for the next time they miss you, need a smile, or want to hear from you." },
  { icon: Sparkles, title: "Make it yours", description: "Set a shared theme, choose your own wallpaper, and give each other nicknames." },
];

export default async function Home() {
  const requestHeaders = await headers();
  const state = await getAccessState();
  const member = state.status === "ok" && state.access.is_active;

  // Installed Capacitor shells still use the root URL as their entry point.
  if (requestHeaders.get("user-agent")?.includes("GhostlineApp")) {
    redirect(member ? "/chat" : state.status === "signed_out" ? "/login" : "/unauthorized");
  }

  return (
    <div className={styles.site}>
      <header className={styles.headerShell}>
      <div className={styles.header}>
        <Link href="/" className={styles.brand}>
          <Image src="/icon.svg" alt="" width={38} height={38} unoptimized /> Loveline
        </Link>
        <nav aria-label="Main navigation" className={styles.nav}>
          <a href="#features" className={styles.desktopLink}>Features</a>
          <a href="#join" className={styles.desktopLink}>How to join</a>
          {!member && <Link href="/login" className={styles.navLogin}>Log in</Link>}
          <Link href={member ? "/chat" : "/signup"} className={`${styles.primary} ${styles.headerCta}`}>{member ? "Open Loveline" : "Get started"}</Link>
        </nav>
      </div>
      </header>

      <main id="main">
        <section aria-labelledby="hero-title" className={styles.hero}>
          <div className={styles.heroCopy}>
            <h1 id="hero-title">A little space<br className={styles.desktopLink} /> <em>for two.</em></h1>
            <p>Text your partner, save the little things, and leave notes for when you miss each other.</p>
            <div className={styles.actions}>
              {member
                ? <Link className={styles.primary} href="/chat">Open Loveline <ArrowRight size={18} /></Link>
                : <Link className={styles.primary} href="/signup">Get started <ArrowRight size={18} /></Link>}
              <Link className={styles.secondary} href="/login/link-device"><QrCode size={18} aria-hidden="true" /> Link a device</Link>
            </div>
            {reviewPreview && !member && <p className={styles.previewNote}>Pricing placeholder · review only: confirm free access and any Loveline Plus pricing before launch.</p>}
            <p className={styles.privacyLine}>Private means access-controlled chats for conversation members. Messages are <strong>not end-to-end encrypted</strong>. <Link href="/privacy">Read how Loveline protects your data.</Link></p>
          </div>
          <figure className={styles.preview}>
            <Heart aria-hidden="true" className={styles.previewHeart} />
            <Sparkles aria-hidden="true" className={styles.previewSparkle} />
            <div className={styles.phone}>
              <div className={styles.phoneHeader}><span><Heart size={20} fill="currentColor" /></span><strong>Our chat</strong></div>
              <div className={styles.messages}>
                <span className={styles.time}>Today</span>
                <p>Made it home? ♡</p>
                <p>Just got in. Miss you already.</p>
                <p>Open the letter I left you 💌</p>
              </div>
              <div className={styles.compose}>Message <Heart size={17} /></div>
            </div>
            <figcaption>Illustrated chat preview</figcaption>
          </figure>
        </section>

        <section id="features" className={styles.section}>
          <h2>Made for the everyday moments</h2>
          <div className={styles.features}>
            {features.map(({ icon: Icon, title, description }) => (
              <article key={title} className={styles.feature}>
                <Icon aria-hidden="true" size={24} />
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="join" className={styles.section}>
          <div className={styles.join}>
            <h2>How to join Loveline</h2>
            <ol>
              <li>Create an account with your email.</li>
              <li>Confirm your email and sign in.</li>
              <li>Tap Invite your partner and share the link privately. Your chat opens when they accept.</li>
            </ol>
          </div>
        </section>

        <section id="faq" className={styles.section}>
          <h2>Frequently asked questions</h2>
          {reviewPreview && <details><summary>How much does Loveline cost?</summary><p className={styles.previewNote}>Pricing placeholder · review only: the owner must confirm what access is available and how any optional plan is priced. No price or free-access claim is being made in this preview.</p></details>}
          <details><summary>Can anyone create an account?</summary><p>Yes. Sign up with your email, or use Google from the login page.</p></details>
          <details><summary>Can I use Loveline on my phone?</summary><p>Yes. Open Loveline in your phone browser and sign in. On iPhone, open Loveline in Safari, tap Share, scroll down to Add to Home Screen, then tap Add. On Android, open Loveline in Chrome, tap the three-dot menu, then Install app or Add to Home screen (where available). Use your normal browser if your device doesn’t offer an install option.</p></details>
          <details><summary>Are my messages end-to-end encrypted?</summary><p>No. Conversation access is restricted by account and membership rules, and messages travel over HTTPS/TLS. The hosting infrastructure encrypts stored data at rest, but the server can read it. Administrators do not see message content by default in the app; policy changes and hosting access are explained in the <Link href="/privacy">privacy notice</Link>.</p></details>
          <details><summary>What if my partner never accepts the invite?</summary><p>Your shared chat does not open until your partner accepts. If the link is no longer available, ask for a fresh invite. There is no need to share your password or access code.</p></details>
          <details><summary>How do I delete my account?</summary><p>Request account deletion using the contact listed in our <Link href="/privacy">privacy notice</Link>. It also explains message deletion and the hosting provider’s backup retention.</p></details>
          <details><summary>What does my partner see?</summary><p>You both see your shared chat and shared theme. Your personal wallpaper is just for you.</p></details>
        </section>
        <section id="support" className={styles.section}>
          <h2>Welcome to Loveline 💚</h2>
          <WelcomeSupport />
        </section>
        {reviewPreview && <section className={styles.section}><div className={styles.join}><h2>Stories from real couples</h2><p className={styles.previewNote}>Social proof placeholder · review only: add genuine testimonials with permission after launch. No testimonials or user counts are claimed here.</p></div></section>}
        <section className={styles.section}>
          <div className={`${styles.join} ${styles.finalCta}`}>
            <h2>Make room for the little things.</h2>
            <p>Start your space, invite your partner, and keep your everyday moments close.</p>
            <Link className={styles.primary} href={member ? "/chat" : "/signup"}>{member ? "Open your space" : "Create your account"} <ArrowRight size={18} /></Link>
          </div>
        </section>
      </main>
      <footer className={styles.footer}><Link href="/">Loveline</Link><a href="#support">Contact Jai</a><Link href="/privacy">Privacy notice</Link><Link href="/terms">Terms (draft)</Link></footer>
    </div>
  );
}
