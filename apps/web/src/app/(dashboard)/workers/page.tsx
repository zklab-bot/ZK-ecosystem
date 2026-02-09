"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Plus, Bot, Play, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import type { Worker } from "@/lib/api";
import { cn } from "@/lib/utils";

export default function WorkersPage() {
  const router = useRouter();
  const { isLoading: authLoading, isAuthenticated } = useAuth();
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create form state
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formType, setFormType] = useState("scraper");
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authLoading, isAuthenticated, router]);

  const fetchWorkers = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    try {
      const data = await api.getWorkers();
      setWorkers(data.items || []);
    } catch (err) {
      console.error("Failed to fetch workers:", err);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchWorkers();
  }, [fetchWorkers]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!formName.trim()) {
      setFormError("Worker name is required.");
      return;
    }

    setIsCreating(true);
    try {
      await api.createWorker({
        name: formName.trim(),
        description: formDescription.trim(),
        type: formType,
        config: {},
      });
      setFormName("");
      setFormDescription("");
      setFormType("scraper");
      setShowCreateForm(false);
      await fetchWorkers();
    } catch (err: any) {
      setFormError(err?.message || "Failed to create worker.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleExecute(workerId: string, e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await api.executeWorker(workerId);
      router.push("/executions");
    } catch (err) {
      console.error("Failed to execute worker:", err);
    }
  }

  if (authLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 w-48 bg-gray-800 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Card key={i}>
              <div className="p-6">
                <div className="h-6 w-32 bg-gray-800 rounded mb-3" />
                <div className="h-4 w-full bg-gray-800/50 rounded mb-2" />
                <div className="h-4 w-3/4 bg-gray-800/50 rounded" />
              </div>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Workers</h1>
          <p className="text-gray-400 mt-1">
            Manage your AI workers and automation agents.
          </p>
        </div>
        <Button onClick={() => setShowCreateForm(!showCreateForm)}>
          {showCreateForm ? (
            <>
              <X className="h-4 w-4 mr-2" />
              Cancel
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 mr-2" />
              New Worker
            </>
          )}
        </Button>
      </div>

      {/* Create Worker Form */}
      {showCreateForm && (
        <Card className="border-cyan-500/20">
          <CardHeader>
            <CardTitle>Create New Worker</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">
                    Name
                  </label>
                  <Input
                    placeholder="My Worker"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-300">
                    Type
                  </label>
                  <select
                    className="flex h-10 w-full rounded-lg border border-gray-700 bg-[#0a0e1a] px-3 py-2 text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 focus:border-cyan-500 transition-colors"
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                  >
                    <option value="scraper">Scraper</option>
                    <option value="enricher">Enricher</option>
                    <option value="emailer">Emailer</option>
                    <option value="analyzer">Analyzer</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">
                  Description
                </label>
                <Input
                  placeholder="What does this worker do?"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={isCreating}>
                  {isCreating ? "Creating..." : "Create Worker"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Workers Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <div className="p-6">
                <div className="h-6 w-32 bg-gray-800 rounded mb-3" />
                <div className="h-4 w-full bg-gray-800/50 rounded mb-2" />
                <div className="h-4 w-3/4 bg-gray-800/50 rounded" />
              </div>
            </Card>
          ))}
        </div>
      ) : workers.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Bot className="h-12 w-12 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-300 mb-2">
              No workers yet
            </h3>
            <p className="text-gray-500 text-sm mb-4">
              Create your first AI worker to start generating leads.
            </p>
            <Button onClick={() => setShowCreateForm(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Worker
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {workers.map((worker) => (
            <Card
              key={worker.id}
              className={cn(
                "cursor-pointer group hover:border-cyan-500/30 transition-all duration-200",
                worker.status === "active" && "border-l-2 border-l-cyan-500/50"
              )}
              onClick={() => router.push(`/workers/${worker.id}`)}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
                      <Bot className="h-4 w-4 text-cyan-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white group-hover:text-cyan-400 transition-colors">
                        {worker.name}
                      </h3>
                    </div>
                  </div>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "text-[10px] uppercase tracking-wider",
                      worker.status === "active" &&
                        "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
                      worker.status === "error" &&
                        "bg-red-500/10 text-red-400 border-red-500/20"
                    )}
                  >
                    {worker.status}
                  </Badge>
                </div>

                <p className="text-sm text-gray-400 mb-4 line-clamp-2">
                  {worker.description || "No description provided."}
                </p>

                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px] uppercase">
                    {worker.type}
                  </Badge>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/10"
                    onClick={(e) => handleExecute(worker.id, e)}
                  >
                    <Play className="h-3 w-3 mr-1" />
                    Run
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
