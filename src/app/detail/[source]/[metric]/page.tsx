import { notFound } from "next/navigation";
import ExplorerView from "@/app/components/explorer-view";
import { getDataSources, getThresholds } from "@/lib/operations";

export default async function DetailPage({ params }: { params: Promise<{ source: string; metric: string }> }) {
 const { source, metric } = await params;
const [sources, thresholds] = await Promise.all([getDataSources(), getThresholds()]);
if (!sources.some((item) => item.active && item.id === source) || !thresholds.some((item) => item.active && item.metric === metric)) notFound();
 return <ExplorerView mode="detail" source={source} metric={metric} />;
}