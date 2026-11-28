export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-6 sm:px-12">
      <header className="flex items-center gap-3 border-b border-[#a17d61]/40 py-6">
        <span className="gate" aria-hidden="true" />
        <span className="font-serif text-3xl font-bold">Reksa</span>
      </header>
      <section className="grid items-center gap-12 py-16 md:min-h-[70vh] md:grid-cols-2 md:py-24">
        <div>
          <h1 className="font-serif text-6xl leading-none tracking-tight sm:text-7xl">Jaga<br />berkasmu.</h1>
          <p className="mt-6 max-w-sm text-lg leading-relaxed">Perangkat open source yang mengutamakan privasi untuk melindungi, mengunduh, dan berbagi berkas.</p>
          <a className="mt-8 inline-flex rounded-full bg-[#3a261e] px-6 py-3 font-semibold text-[#fff5e6] hover:bg-[#63402f] focus-visible:outline-2 focus-visible:outline-offset-4" href="#mulai">Get Started <span className="ml-3" aria-hidden="true">↘</span></a>
        </div>
        <div className="art" aria-hidden="true"><span className="eye"><span /></span></div>
      </section>
      <section id="mulai" className="border-t border-[#a17d61]/40 py-12">
        <h2 className="font-serif text-3xl">Mulai dengan Reksa</h2>
        <p className="mt-3">Alat pengelolaan berkas Reksa masih dalam pengembangan.</p>
      </section>
    </main>
  );
}
