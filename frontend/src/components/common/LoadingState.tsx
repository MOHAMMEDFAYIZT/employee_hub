import { Loader2 } from "lucide-react";

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({ message = "Loading data..." }: LoadingStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      <p className="mt-3 text-sm text-slate-500">{message}</p>
    </div>
  );
}
