import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Templates from "./pages/Templates";
import MatchingPreview from "./pages/MatchingPreview";
import Scheduled from "./pages/Scheduled";
import RetryConfig from "./pages/RetryConfig";
import Analytics from "./pages/Analytics";
import Segments from "./pages/Segments";

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/templates"} component={Templates} />
      <Route path={"/matching"} component={MatchingPreview} />
      <Route path={"/scheduled"} component={Scheduled} />
      <Route path={"/retry-config"} component={RetryConfig} />
      <Route path={"/analytics"} component={Analytics} />
      <Route path={"/segments"} component={Segments} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="dark"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
