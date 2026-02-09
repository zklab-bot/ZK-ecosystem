"use client";

import React, { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";

interface StatsCardProps {
  icon: LucideIcon;
  value: number;
  label: string;
  trend?: { value: number; direction: "up" | "down" };
  className?: string;
}

function useAnimatedNumber(target: number, duration = 1200) {
  const [current, setCurrent] = useState(0);
  const frameRef = useRef<number>();

  useEffect(() => {
    const start = performance.now();
    const from = 0;

    function animate(now: number) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCurrent(Math.floor(from + (target - from) * eased));

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    }

    frameRef.current = requestAnimationFrame(animate);
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [target, duration]);

  return current;
}

export function StatsCard({ icon: Icon, value, label, trend, className }: StatsCardProps) {
  const animatedValue = useAnimatedNumber(value);

  return (
    <Card
      className={cn(
        "relative overflow-hidden group hover:border-cyan-500/30 transition-all duration-300",
        className
      )}
    >
      {/* Glow effect */}
      <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      <div className="absolute -top-1 -right-1 w-20 h-20 bg-cyan-500/5 rounded-full blur-2xl" />

      <div className="relative p-6">
        <div className="flex items-start justify-between">
          <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
            <Icon className="h-5 w-5 text-cyan-400" />
          </div>
          {trend && (
            <div
              className={cn(
                "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full",
                trend.direction === "up"
                  ? "text-emerald-400 bg-emerald-500/10"
                  : "text-red-400 bg-red-500/10"
              )}
            >
              {trend.direction === "up" ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              {trend.value}%
            </div>
          )}
        </div>

        <div className="mt-4">
          <p className="text-3xl font-bold text-white tracking-tight">
            {animatedValue.toLocaleString()}
          </p>
          <p className="text-sm text-gray-400 mt-1">{label}</p>
        </div>
      </div>
    </Card>
  );
}
