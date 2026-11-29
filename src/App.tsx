import { Header } from "./components/Header";
import { GoalTab } from "./components/GoalTab";
import { LogTab } from "./components/LogTab";
import { PlanTab } from "./components/PlanTab";
import { AppProvider, useAppState } from "./state";

function Shell() {
  const { prefs } = useAppState();
  return (
    <div className="band">
      <div className="wrap">
        <Header />
        {prefs.tab === "plan" && <PlanTab />}
        {prefs.tab === "log" && <LogTab />}
        {prefs.tab === "goal" && <GoalTab />}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
