export default function EditorLoading() {
  return (
    <div className="h-screen flex flex-col items-center justify-center bg-[#0d0d0d] gap-4">
      <div className="w-10 h-10 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-gray-400">Loading editor…</p>
    </div>
  );
}
