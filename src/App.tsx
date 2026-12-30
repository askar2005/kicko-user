import { lazy, Suspense } from "react";
import { LanguageProvider } from "./context/LanguageContext";
import AppRoutes from "./routes";
import "./index.css";

const AIAssistant = lazy(() => import("./components/AI/AIAssistant"));

function App() {
  return (
    <LanguageProvider>
      <div className="min-h-screen">
        <AppRoutes />
      </div>

      {/* AI Chatbot */}
      <Suspense fallback={null}>
        <AIAssistant />
      </Suspense>
    </LanguageProvider>
  );
}

export default App;