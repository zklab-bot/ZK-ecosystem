"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bot,
  Zap,
  Users,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatsCard } from "@/components/stats-card";
import { StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";

export default function DashboardPage() {
  const router = useRouter();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();

  const [workers, setWorkers] = useState<any[]>([]);
  const [executions, setExecutions] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalWorkers: 0,
    activeExecutions: 0,
    totalLeads: 0,
    conversionRate: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    if (!isAuthenticated) return;

    async function fetchData() {
      setIsLoading(true);
      try {
        const [workersRes, executionsRes, leadsRes] = await Promise.allSettled([
          api.getWorkers(),
          api.getExecutions({ limit: 5 }),
          api.getLeads({ limit: 10 }),
        ]);

        const workersData =
          workersRes.status === "fulfilled" ? workersRes.value.items : [];
        const executionsData =
          executionsRes.status === "fulfilled"
            ? executionsRes.value.items
            : [];
        const leadsData =
          leadsRes.status === "fulfilled" ? leadsRes.value.items : [];
        const leadsTotal =
          leadsRes.status === "fulfilled" ? leadsRes.value.total : 0;

        setWorkers(workersData);
        setExecutions(executionsData);
        setLeads(leadsData);

        const activeExecs = executionsData.filter(
          (e: any) => e.status === "running" || e.status === "pending"
        ).length;
        const convertedLeads = leadsData.filter(
          (l: any) => l.status === "converted"
        ).length;
        const rate =
          leadsTotal > 0
            ? Math.round((convertedLeads / leadsTotal) * 100)
            : 0;

        setStats({
          totalWorkers: workersData.length,
          activeExecutions: activeExecs,
          totalLeads: leadsTotal,
          conversionRate: rate,
        });
      } catch (err) {
        console.error("Failed to fetch dashboard data:", err);
      } finally {
        setIsLoading(false);
      }
    }

    fetchData();
  }, [isAuthenticated]);

  if (authLoading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div>
        <h1 className="text-3xl font-bold text-white">
          Welcome back
          {user?.name ? (
            <span className="text-cyan-400">, {user.name}</span>
          ) : null}
        </h1>
        <p className="text-gray-400 mt-1">
          Here&apos;s an overview of your lead generation pipeline.
        </p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isLoading ? (
          <>
            {[...Array(4)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <div className="p-6">
                  <div className="w-10 h-10 bg-gray-800 rounded-lg" />
                  <div className="mt-4 h-8 w-20 bg-gray-800 rounded" />
                  <div className="mt-2 h-4 w-28 bg-gray-800 rounded" />
                </div>
              </Card>
            ))}
          </>
        ) : (
          <>
            <StatsCard
              icon={Bot}
              value={stats.totalWorkers}
              label="Total Workers"
              trend={{ value: 12, direction: "up" }}
            />
            <StatsCard
              icon={Zap}
              value={stats.activeExecutions}
              label="Active Executions"
            />
            <StatsCard
              icon={Users}
              value={stats.totalLeads}
              label="Total Leads"
              trend={{ value: 8, direction: "up" }}
            />
            <StatsCard
              icon={TrendingUp}
              value={stats.conversionRate}
              label="Conversion Rate %"
              trend={{ value: 3, direction: "up" }}
            />
          </>
        )}
      </div>

      {/* Recent Executions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Executions</CardTitle>
          <button
            onClick={() => router.push("/executions")}
            className="text-sm text-cyan-400 hover:text-cyan-300 transition-colors"
          >
            View all
          </button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-gray-800/50 rounded animate-pulse"
                />
              ))}
            </div>
          ) : executions.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-8">
              No executions yet. Run a worker to get started.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Worker</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Started</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {executions.map((execution: any) => (
                  <TableRow
                    key={execution.id}
                    className="cursor-pointer"
                    onClick={() =>
                      router.push(`/executions?id=${execution.id}`)
                    }
                  >
                    <TableCell className="font-mono text-xs text-gray-500">
                      {execution.id?.slice(0, 8)}...
                    </TableCell>
                    <TableCell>{execution.workerId}</TableCell>
                    <TableCell>
                      <StatusBadge
                        status={execution.status?.toUpperCase()}
                        type="execution"
                      />
                    </TableCell>
                    <TableCell className="text-gray-500 text-sm">
                      {execution.startedAt
                        ? formatDate(execution.startedAt)
                        : execution.createdAt
                          ? formatDate(execution.createdAt)
                          : "-"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recent Leads */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Leads</CardTitle>
          <button
            onClick={() => router.push("/leads")}
            className="text-sm text-cyan-400 hover:text-cyan-300 transition-colors"
          >
            View all
          </button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-gray-800/50 rounded animate-pulse"
                />
              ))}
            </div>
          ) : leads.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-8">
              No leads discovered yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead: any) => (
                  <TableRow
                    key={lead.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/leads?id=${lead.id}`)}
                  >
                    <TableCell className="font-medium text-white">
                      {lead.name}
                    </TableCell>
                    <TableCell className="text-gray-400">
                      {lead.email || "-"}
                    </TableCell>
                    <TableCell className="text-gray-400">
                      {lead.company || "-"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={lead.status?.toUpperCase()}
                        type="lead"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** Skeleton placeholder while auth is resolving */
function DashboardSkeleton() {
  return (
    <div className="space-y-8 animate-pulse">
      <div>
        <div className="h-9 w-72 bg-gray-800 rounded" />
        <div className="h-5 w-96 bg-gray-800/50 rounded mt-2" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <div className="p-6">
              <div className="w-10 h-10 bg-gray-800 rounded-lg" />
              <div className="mt-4 h-8 w-20 bg-gray-800 rounded" />
              <div className="mt-2 h-4 w-28 bg-gray-800 rounded" />
            </div>
          </Card>
        ))}
      </div>
      <Card>
        <div className="p-6">
          <div className="h-6 w-44 bg-gray-800 rounded mb-4" />
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-12 bg-gray-800/50 rounded mb-2" />
          ))}
        </div>
      </Card>
    </div>
  );
}
