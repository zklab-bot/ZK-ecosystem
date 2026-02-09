"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  X,
  Star,
  Mail,
  Phone,
  MapPin,
  Building2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import type { Lead } from "@/lib/api";
import { cn, formatDate } from "@/lib/utils";

const LEAD_STATUS_OPTIONS = [
  { label: "All", value: "" },
  { label: "New", value: "new" },
  { label: "Contacted", value: "contacted" },
  { label: "Qualified", value: "qualified" },
  { label: "Converted", value: "converted" },
  { label: "Lost", value: "lost" },
];

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            "h-3.5 w-3.5",
            star <= rating
              ? "text-amber-400 fill-amber-400"
              : "text-gray-700"
          )}
        />
      ))}
    </div>
  );
}

export default function LeadsPage() {
  const router = useRouter();
  const { isLoading: authLoading, isAuthenticated } = useAuth();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Lead detail panel
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authLoading, isAuthenticated, router]);

  const fetchLeads = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    try {
      const params: Record<string, string | number> = {
        page,
        limit: 20,
      };
      if (statusFilter) params.status = statusFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const data = await api.getLeads(params);
      setLeads(data.items || []);
      setTotalPages(data.totalPages || 1);
      setTotal(data.total || 0);
    } catch (err) {
      console.error("Failed to fetch leads:", err);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, page, statusFilter, searchQuery]);

  useEffect(() => {
    const debounce = setTimeout(() => {
      fetchLeads();
    }, 300);
    return () => clearTimeout(debounce);
  }, [fetchLeads]);

  function handleStatusChange(value: string) {
    setStatusFilter(value);
    setPage(1);
  }

  function handleSearchChange(value: string) {
    setSearchQuery(value);
    setPage(1);
  }

  async function handleExport() {
    try {
      const blob = await api.exportLeads();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `leads-export-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export leads:", err);
    }
  }

  function openDetail(lead: Lead) {
    setSelectedLead(lead);
    setIsDetailOpen(true);
  }

  function closeDetail() {
    setIsDetailOpen(false);
    setTimeout(() => setSelectedLead(null), 300);
  }

  if (authLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 w-48 bg-gray-800 rounded" />
        <div className="h-10 w-full bg-gray-800 rounded" />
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Leads</h1>
          <p className="text-gray-400 mt-1">
            Manage and track your generated leads.
          </p>
        </div>
        <Button variant="outline" onClick={handleExport}>
          <Download className="h-4 w-4 mr-2" />
          Export CSV
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
        <Input
          className="pl-10"
          placeholder="Search leads by name, email, company..."
          value={searchQuery}
          onChange={(e) => handleSearchChange(e.target.value)}
        />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-sm text-gray-400">Status:</span>
        <div className="flex gap-2">
          {LEAD_STATUS_OPTIONS.map((option) => (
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
          {total} lead{total !== 1 ? "s" : ""} total
        </span>
      </div>

      {/* Leads Table */}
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
          ) : leads.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-gray-500">
                No leads found
                {searchQuery ? ` matching "${searchQuery}"` : ""}
                {statusFilter ? ` with status "${statusFilter}"` : ""}.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow
                    key={lead.id}
                    className="cursor-pointer"
                    onClick={() => openDetail(lead)}
                  >
                    <TableCell className="font-medium text-white">
                      {lead.name}
                    </TableCell>
                    <TableCell className="text-gray-400">
                      {lead.email || "-"}
                    </TableCell>
                    <TableCell className="text-gray-400">
                      {lead.phone || "-"}
                    </TableCell>
                    <TableCell className="text-gray-400">
                      {lead.company || "-"}
                    </TableCell>
                    <TableCell className="text-gray-400 text-sm">
                      {lead.source || "-"}
                    </TableCell>
                    <TableCell>
                      {lead.score !== undefined && lead.score !== null ? (
                        <StarRating rating={Math.round(lead.score / 20)} />
                      ) : (
                        <span className="text-gray-600">-</span>
                      )}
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

      {/* Lead Detail Slide-Out Panel */}
      {/* Backdrop */}
      <div
        className={cn(
          "fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300",
          isDetailOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        onClick={closeDetail}
      />

      {/* Panel */}
      <div
        className={cn(
          "fixed top-0 right-0 h-full w-full max-w-lg bg-[#111827] border-l border-gray-800 z-50 shadow-2xl transform transition-transform duration-300 overflow-y-auto",
          isDetailOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        {selectedLead && (
          <div className="p-6 space-y-6">
            {/* Panel Header */}
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-white">
                  {selectedLead.name}
                </h2>
                <p className="text-sm text-gray-400 mt-1">
                  Lead ID: {selectedLead.id}
                </p>
              </div>
              <button
                onClick={closeDetail}
                className="p-2 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Status */}
            <div className="flex items-center gap-3">
              <StatusBadge
                status={selectedLead.status?.toUpperCase()}
                type="lead"
              />
              {selectedLead.score !== undefined && selectedLead.score !== null && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">Score:</span>
                  <StarRating rating={Math.round(selectedLead.score / 20)} />
                </div>
              )}
            </div>

            {/* Contact Info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-gray-400 uppercase tracking-wider">
                  Contact Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {selectedLead.email && (
                  <div className="flex items-center gap-3 text-sm">
                    <Mail className="h-4 w-4 text-gray-500" />
                    <span className="text-gray-300">{selectedLead.email}</span>
                  </div>
                )}
                {selectedLead.phone && (
                  <div className="flex items-center gap-3 text-sm">
                    <Phone className="h-4 w-4 text-gray-500" />
                    <span className="text-gray-300">{selectedLead.phone}</span>
                  </div>
                )}
                {selectedLead.company && (
                  <div className="flex items-center gap-3 text-sm">
                    <Building2 className="h-4 w-4 text-gray-500" />
                    <span className="text-gray-300">
                      {selectedLead.company}
                    </span>
                  </div>
                )}
                {selectedLead.source && (
                  <div className="flex items-center gap-3 text-sm">
                    <MapPin className="h-4 w-4 text-gray-500" />
                    <span className="text-gray-300">
                      {selectedLead.source}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Metadata */}
            {selectedLead.metadata &&
              Object.keys(selectedLead.metadata).length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm text-gray-400 uppercase tracking-wider">
                      Additional Data
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {Object.entries(selectedLead.metadata).map(
                        ([key, value]) => (
                          <div
                            key={key}
                            className="flex items-start justify-between text-sm"
                          >
                            <span className="text-gray-500 capitalize">
                              {key.replace(/_/g, " ")}
                            </span>
                            <span className="text-gray-300 text-right max-w-[60%]">
                              {String(value)}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

            {/* Timeline */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm text-gray-400 uppercase tracking-wider">
                  Timeline
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Created</span>
                  <span className="text-gray-300">
                    {formatDate(selectedLead.createdAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Last Updated</span>
                  <span className="text-gray-300">
                    {formatDate(selectedLead.updatedAt)}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <Button
                className="flex-1"
                onClick={() => {
                  closeDetail();
                  router.push(`/leads/${selectedLead.id}`);
                }}
              >
                View Full Details
              </Button>
              <Button
                variant="destructive"
                onClick={async () => {
                  try {
                    await api.deleteLead(selectedLead.id);
                    closeDetail();
                    fetchLeads();
                  } catch (err) {
                    console.error("Failed to delete lead:", err);
                  }
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
