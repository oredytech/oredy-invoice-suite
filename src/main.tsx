import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

import { registerAppWorker } from './lib/pwaRegistration';

void registerAppWorker().catch(() => {});
const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
