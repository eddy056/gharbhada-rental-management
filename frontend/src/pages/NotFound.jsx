import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="max-w-md p-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
          <Compass size={26} />
        </span>
        <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">Page not found</h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          That page does not exist or was moved. Let’s get you back to the dashboard.
        </p>
        <Link to="/" className="mt-5 inline-flex">
          <Button icon={Home}>Back to dashboard</Button>
        </Link>
      </Card>
    </div>
  );
}
