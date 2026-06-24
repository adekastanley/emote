import ExpressionPrism from '../../components/ExpressionPrism';

export const metadata = {
  title: 'Expression Prism',
  description: 'An interactive generative art installation driven by real-time facial geometry.',
};

export default function ExpressionPage() {
  return (
    <main className="w-full min-h-screen overflow-hidden bg-slate-950">
      <ExpressionPrism />
    </main>
  );
}
