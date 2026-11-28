import Image from "next/image";

const tools = [
  { name: "Protect", detail: "Inspect and clean your files on your device.", processing: "Local processing" },
  { name: "Download", detail: "Retrieve public files through a controlled relay.", processing: "Network-assisted" },
  { name: "Share", detail: "Send temporary links to files encrypted on your device.", processing: "Encrypted cloud storage" },
];

export default function Home() {
  return (
    <main id="home">
      <header className="shell flex flex-wrap items-center justify-between gap-4 py-5">
        <a href="#home" className="flex items-center gap-3 font-serif text-2xl tracking-wider">
          <Image src="/gapura.svg" width={28} height={28} alt="" />
          REKSA
        </a>
        <nav aria-label="Main navigation" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <a href="#home">Home</a>
          <a href="#tools">Tools</a>
          <a href="#about">About</a>
          <a href="https://github.com/samudsamudra/reksa/tree/main/docs">Documentation</a>
          <a href="https://github.com/samudsamudra/reksa">GitHub</a>
        </nav>
      </header>
      <section className="hero">
        <div className="shell grid items-center gap-10 py-14 md:min-h-[78svh] md:grid-cols-[1fr_1.2fr] md:py-20">
          <div>
            <p className="eyebrow">Open source digital privacy platform</p>
            <h1 className="mt-5 font-serif text-5xl leading-[.97] tracking-tight sm:text-6xl lg:text-7xl">Privacy is a right, not a privilege.</h1>
            <p className="mt-6 max-w-sm text-lg leading-relaxed">Protect, download, and share your files with greater control over your digital privacy.</p>
            <a className="cta mt-8 inline-flex items-center gap-4 px-6 py-3 font-semibold" href="#tools">Get Started <span aria-hidden="true">↘</span></a>
          </div>
          <div className="art" aria-hidden="true"><span className="eye"><span /></span></div>
        </div>
      </section>
      <section id="tools" className="shell py-16" aria-labelledby="tools-title">
        <h2 id="tools-title" className="font-serif text-4xl sm:text-5xl">Protect. Download. Share.</h2>
        <a href="/tools/url-cleaner" className="mt-5 inline-block font-semibold underline underline-offset-4">Open URL Tracking Cleaner</a>
        <a href="/tools/jpeg-privacy" className="mt-5 ml-5 inline-block font-semibold underline underline-offset-4">Open JPEG Metadata Inspector &amp; Cleaner</a>
        <a href="/tools/file-encryption" className="mt-5 ml-5 inline-block font-semibold underline underline-offset-4">Open Local File Encryption</a>
        <a href="/tools/checksum" className="mt-5 ml-5 inline-block font-semibold underline underline-offset-4">Open SHA-256 File Checksum</a>
        <ul className="mt-8 grid gap-5 md:grid-cols-3">
          {tools.map((tool) => (
            <li key={tool.name} className="tool p-5">
              <p className="eyebrow">{tool.processing} · Planned</p>
              <h3 className="mt-3 font-serif text-3xl">{tool.name}</h3>
              <p className="mt-2">{tool.detail}</p>
            </li>
          ))}
        </ul>
      </section>
      <section id="about" className="about">
        <div className="shell py-14">
          <h2 className="font-serif text-4xl">Privacy starts on your device.</h2>
          <p className="mt-4 max-w-prose leading-relaxed">REKSA is building open-source tools for local file inspection and cleanup. When a tool needs a relay or encrypted storage, the directory identifies that processing boundary.</p>
        </div>
      </section>
      <footer className="shell py-6 text-sm">REKSA · Open source</footer>
    </main>
  );
}
