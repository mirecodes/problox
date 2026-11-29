import { Component, type ReactNode } from "react";
import { Header } from "./components/Header";
import { GoalTab } from "./components/GoalTab";
import { LogTab } from "./components/LogTab";
import { PlanTab } from "./components/PlanTab";
import { AppProvider, useAppState } from "./state";

/** keeps one crashing tab from blanking the whole page */
class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.error(e);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Shell() {
  const { prefs, t } = useAppState();
  return (
    <div className="band">
      <div className="wrap">
        <Header />
        {/* key resets the boundary when the tab changes */}
        <Boundary key={prefs.tab} fallback={<p className="note">{t("이 화면을 그리지 못했어요. 다른 탭으로 갔다 오거나 새로고침해 주세요.")}</p>}>
          {prefs.tab === "plan" && <PlanTab />}
          {prefs.tab === "log" && <LogTab />}
          {prefs.tab === "goal" && <GoalTab />}
        </Boundary>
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
