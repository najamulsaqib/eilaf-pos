export default function AuthErrorBox({ message }: { message: string }) {
  return (
    <div className="rounded-lg bg-stat-red-icon-bg border border-stat-red-border px-4 py-3">
      <p className="text-sm text-stat-red-icon text-center">{message}</p>
    </div>
  );
}
