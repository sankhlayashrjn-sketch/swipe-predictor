import MyScripts from "@/components/MyScripts";

export default function ScriptsPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-5xl font-extrabold tracking-tight">My scripts</h1>
        <p className="text-white/65 mt-3 max-w-2xl text-lg">Every script you check is saved here, with each version and its score, so you can pick up where you left off.</p>
      </div>
      <MyScripts />
    </div>
  );
}
