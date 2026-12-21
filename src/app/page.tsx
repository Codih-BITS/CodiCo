export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold tracking-tight">CodiCo</h1>
      <p className="max-w-md text-lg text-zinc-600 dark:text-zinc-400">
        Project status that updates itself from GitHub. Built by Team Codih.
      </p>
      <p className="text-sm text-zinc-500">
        Sign in with GitHub is coming soon. See the issues on GitHub for what to build next.
      </p>
    </main>
  );
}
