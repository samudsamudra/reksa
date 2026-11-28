import Image from "next/image";

import ToolCatalog from "./catalog";

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="shell site-header-inner">
          <a href="/" className="wordmark" aria-label="REKSA home">
            <span className="wordmark-icon"><Image src="/gapura.svg" width={25} height={25} alt="" /></span>
            REKSA
          </a>
          <nav aria-label="Main navigation" className="site-nav">
            <a href="#tools">Tools</a>
            <a href="#about">About</a>
            <a href="https://github.com/samudsamudra/reksa/tree/main/docs">Docs</a>
            <a className="repo-link" href="https://github.com/samudsamudra/reksa">GitHub <span aria-hidden="true">↗</span></a>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <section className="hero hero-editorial">
          <div className="shell hero-grid">
            <div className="hero-copy">
              <p className="eyebrow hero-kicker">Open source privacy tools</p>
              <h1>Privacy is a right,<br className="hidden lg:block" /> <em>not a privilege.</em></h1>
              <p className="hero-summary">Clean links, remove sensitive metadata, and protect your files right in your browser.</p>
              <a className="cta hero-action" href="#tools">Get Started <span aria-hidden="true">↘</span></a>
            </div>
            <div className="art" aria-hidden="true">
              <span className="art-detail art-detail-top" />
              <span className="eye"><span /></span>
              <span className="art-detail art-detail-bottom" />
            </div>
          </div>
        </section>
        <section id="tools" className="shell tools-section" aria-labelledby="tools-title">
          <div className="section-intro">
            <h2 id="tools-title">Protect. Download. Share.</h2>
            <p>Open a tool to get started. Each listing shows where your data is processed.</p>
          </div>
          <ToolCatalog />
        </section>
        <section id="about" className="about">
          <div className="shell about-grid">
            <h2>Privacy starts<br /> on your device.</h2>
            <div>
              <p>REKSA’s local tools keep the files and links you enter in your browser. You can use them without an account.</p>
              <a href="https://github.com/samudsamudra/reksa/blob/main/docs/PRIVACY-MODEL.md">Read the privacy model <span aria-hidden="true">↗</span></a>
            </div>
          </div>
        </section>
      </main>
      <footer className="shell site-footer">
        <span className="font-serif text-xl tracking-widest">REKSA</span>
        <a href="https://github.com/samudsamudra/reksa">Open source on GitHub <span aria-hidden="true">↗</span></a>
      </footer>
    </>
  );
}
