"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { ProgressBar } from "@/components/progress-bar";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import type { Execution } from "@/lib/api";
import { formatDate } from "@/lib/utils";

const STATUS_OPTIONS = [
  { label: "All", value: "" },
  { label: "Pending", value: "pending" },
  { label: "Running", value: "running" },
  { label: "Completed", value: "completed" },
  { label: "Failed", value: "failed" },
  { label: "Cancelled", value: "cancelled" },
];

export default function ExecutionsPage() {
  const router = useRouter();
  const { isLoading: authLoading, isAuthenticated } = useAuth();
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authLoading, isAuthenticated, router]);

  const fetchExecutions = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    try {
      const params: Record<string, string | number> = {
        page,
        limit: 20,
      };
      if (statusFilter) {
        params.status = statusFilter;
      }
      const data = await api.getExecutions(params);
      setExecutions(data.items || []);
      setTotalPages(data.totalPages || 1);
      setTotal(data.total || 0);
    } catch (err) {
      console.error("Failed to fetch executions:", err);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, page, statusFilter]);

  useEffect(() => {
    fetchExecutions();
  }, [fetchExecutions]);

  function handleStatusChange(value: string) {
    setStatusFilter(value);
    setPage(1);
  }

  function getDuration(execution: Execution): string {
    if (!execution.startedAt) return "-";
    const start = new Date(execution.startedAt).getTime();
    const end = execution.completedAt
      ? new Date(execution.completedAt).getTime()
      : Date.now();
    const seconds = Math.floor((end - start) / 1000);

    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSecs = seconds % 60;
    if (minutes < 60) return `${minutes}m ${remainingSecs}s`;
    const hours = Math.floor(minutes / 60);
    const remainingMins = minutes % 60;
    return `${hours}h ${remainingMins}m`;
  }

  function getProgress(execution: Execution): number {
    if (execution.status === "completed") return 100;
    if (execution.status === "failed" || execution.status === "cancelled") return 0;
    if (execution.status === "pending") return 0;
    // For running, estimate or use output progress if available
    const progress = (execution.output as any)?.progress;
    return typeof progress === "number" ? progress : 50;
  }

  if (authLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 w-48 bg-gray-800 rounded" />
        <Card>
          <div className="p-6">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="h-12 bg-gray-800/50 rounded mb-2" />
            ))}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white">Executions</h1>
        <p className="text-gray-400 mt-1">
          Monitor and manage worker execution runs.
        </p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-sm text-gray-400">Filter by status:</span>
        <div className="flex gap-2">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              onClick={() => handleStatusChange(option.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === option.value
                  ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30"
                  : "bg-gray-800/50 text-gray-400 border border-gray-700 hover:border-gray-600"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <span className="text-sm text-gray-500 ml-auto">
          {total} execution{total !== 1 ? "s" : ""} total
        </span>
      </div>

      {/* Executions Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[...Array(10)].map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-gray-800/50 rounded animate-pulse"
                />
              ))}
            </div>
          ) : executions.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-gray-500">
                No executions found
                {statusFilter ? ` with status "${statusFilter}"` : ""}.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Worker</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-48">Progress</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Duration</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {executions.map((execution) => (
                  <TableRow
                    key={execution.id}
                    className="cursor-pointer"
                    onClick={() => router.push(`/executions/${execution.id}`)}
                  >
                    <TableCell className="font-mono text-xs text-gray-500">
                      {execution.id?.slice(0, 8)}...
                    </TableCell>
                    <TableCell className="text-gray-300">
                      {execution.workerId}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={execution.status?.toUpperCase()}
                        type="execution"
                      />
                    </TableCell>
                    <TableCell>
                      <ProgressBar
                        value={getProgress(execution)}
                        size="sm"
                        showLabel={execution.status === "running"}
                      />
                    </TableCell>
                    <TableCell className="text-gray-500 text-sm">
                      {execution.startedAt
                        ? formatDate(execution.startedAt)
                        : "-"}
                    </TableCell>
                    <TableCell className="text-gray-500 text-sm font-mono">
                      {getDuration(execution)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
