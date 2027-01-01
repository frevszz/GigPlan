import CloudBackground from "@/components/cloud-background";
import Dashboard from "@/components/dashboard";
import Navbar from "@/components/navbar";

export default function Home() {
  return (
    <>
      <Navbar mobileProfile mobileDashboardHeader />
      <div className="relative isolate min-h-[calc(100vh-65px)] overflow-hidden">
        <CloudBackground />
        <Dashboard />
      </div>
    </>
  );
}
