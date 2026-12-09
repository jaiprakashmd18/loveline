export function WelcomeSupport() {
  return (
    <div className="grid gap-3 leading-relaxed">
      <p>Whether you’re sitting side by side or counting down the days until you see each other again, this is a little space for the two of you. Invite your person and send them something you’ve been meaning to say.</p>
      <SupportContacts />
      <p>With love, Jai 💚</p>
    </div>
  );
}

export function SupportContacts() {
  return (
    <div className="grid gap-3 leading-relaxed">
      <p>For general help, email Loveline support. For a bug or an urgent issue with the app, use the report address or reach out on WhatsApp.</p>
      <ul className="grid gap-2">
        <li>General support · <a className="break-all underline" href="mailto:contact@loveline.space">contact@loveline.space</a></li>
        <li>Bug reports · <a className="break-all underline" href="mailto:report@loveline.space">report@loveline.space</a></li>
        <li>Contact Jai · <a className="break-all underline" href="mailto:jaiprakash@loveline.space">jaiprakash@loveline.space</a></li>
        <li>WhatsApp · <a className="underline" href="https://wa.me/995597944143" target="_blank" rel="noopener noreferrer">+995 597 944 143</a></li>
        <li>Instagram · <a className="underline" href="https://www.instagram.com/loveline.space/" target="_blank" rel="noopener noreferrer">@loveline.space</a></li>
      </ul>
      <p>For bugs, tell me what you tapped and what happened next. Please hide private messages in screenshots.</p>
    </div>
  );
}
