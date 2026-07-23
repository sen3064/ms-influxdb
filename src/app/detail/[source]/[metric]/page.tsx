import { notFound } from "next/navigation";
import ExplorerView from "@/app/components/explorer-view";

const sources = ["server-01", "server-02", "server-03"];
const metrics = ["cpu_usage", "memory_usage", "disk_usage", "temperature"];

export default async function DetailPage({ params }: { params: Promise<{ source: string; metric: string }> }) {
 const { source, metric } = await params;
 if (!sources.includes(source) || !metrics.includes(metric)) notFound();
 return <ExplorerView mode="detail" source={source} metric={metric} />;
}