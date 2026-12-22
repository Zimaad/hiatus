import { BtnLink } from "./components/Btn";
import Shell from "./components/Shell";

export default function NotFound() {
  return (
    <Shell footer={false}>
      <div className="app wrap"><h1 className="display">Nothing here.</h1><p className="mt-5 mb-8 text-xl">This page does not exist, or it has moved.</p><BtnLink href="/">Go to the start</BtnLink></div>
    </Shell>
  );
}
