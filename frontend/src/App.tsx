import React, { useEffect, useState } from "react";
import { setToken } from "./api/client";
import { Layout, NavTab } from "./components/Layout";
import { ConfigurationPage } from "./pages/ConfigurationPage";
import { ConversationsPage } from "./pages/ConversationsPage";
import { LoginPage } from "./pages/LoginPage";
import { LogsPage } from "./pages/LogsPage";
import { OverviewPage } from "./pages/OverviewPage";
import { SimulatorPage } from "./pages/SimulatorPage";
import { UsersPage } from "./pages/UsersPage";

export const App: React.FC = () => {
  const [authenticated, setAuthenticated] = useState<boolean>(() =>
    Boolean(localStorage.getItem("lifesolve_admin_token"))
  );
  const [activeTab, setActiveTab] = useState<NavTab>("overview");

  useEffect(() => {
    const handler = () => setAuthenticated(false);
    window.addEventListener("lifesolve:unauthorized", handler);
    return () => window.removeEventListener("lifesolve:unauthorized", handler);
  }, []);

  if (!authenticated) {
    return <LoginPage onSuccess={() => setAuthenticated(true)} />;
  }

  const handleLogout = () => {
    setToken(null);
    setAuthenticated(false);
  };

  return (
    <Layout activeTab={activeTab} onSelectTab={setActiveTab} onLogout={handleLogout}>
      {activeTab === "overview" && <OverviewPage />}
      {activeTab === "conversations" && <ConversationsPage />}
      {activeTab === "users" && <UsersPage />}
      {activeTab === "config" && <ConfigurationPage />}
      {activeTab === "simulator" && <SimulatorPage />}
      {activeTab === "logs" && <LogsPage />}
    </Layout>
  );
};

export default App;
