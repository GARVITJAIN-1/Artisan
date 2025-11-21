"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LineChart,
  Target,
  Lightbulb,
  Boxes,
  Edit3,
  Flag,
  CheckCircle,
  Users,
} from "lucide-react";
import { useLanguage } from "@/context/language-context";

/**
 * Collapsible Sidebar:
 * - collapsed (default): narrow (icons only)
 * - on hover (or focus within): expands to show labels and logo
 *
 * NOTES:
 * - Replace DEFAULT_LOGO_PATH with '/artisan-logo.png' after you copy the uploaded file into your project's public/ folder.
 * - The uploaded dev-only path (from this chat session) is used below so you can test quickly:
 *   /mnt/data/c918caa3-e790-4f7c-b362-649d54f23baf.png
 */

const DEFAULT_LOGO_PATH = "/mnt/data/c918caa3-e790-4f7c-b362-649d54f23baf.png";

export function Sidebar() {
  const pathname = usePathname();
  const { t } = useLanguage();

  // Features using translation keys
  const features = [
    { key: "sidebar.marketInsights", path: "/artisan-assist", icon: LineChart },
    { key: "sidebar.challenges", path: "/artconnect/challenges", icon: Target },
    {
      key: "sidebar.inspirationCorner",
      path: "/inspiration-corner",
      icon: Lightbulb,
    },
    { key: "sidebar.inventory", path: "/inventory", icon: Boxes },
    { key: "sidebar.postCreator", path: "/postCreator", icon: Edit3 },
    { key: "sidebar.governmentSchemes", path: "/schemes", icon: Flag },
    { key: "sidebar.todo", path: "/todo", icon: CheckCircle },
    {
      key: "sidebar.artisanConnect",
      path: "/artconnect/stories",
      icon: Users,
    },
  ];

  return (
    // `group` allows children to react to hover of the whole sidebar.
    // default width w-20 (icons-only). On hover/focus-within expands to w-64.
    <aside
      className="fixed left-0 top-0 h-screen z-40 group"
      aria-label={t("sidebar.appName") || "Sidebar"}
    >
      <div
        className="
          flex h-full flex-col
          bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800
          shadow-lg p-3
          w-20 group-hover:w-64 focus-within:w-64
          transition-[width] duration-200 ease-in-out
          overflow-hidden
        "
      >
        {/* Logo + Title */}
        <div className="flex items-center gap-3 px-1 py-2">
          <div className="relative w-10 h-10 shrink-0">
            <Image
              src={DEFAULT_LOGO_PATH}
              alt={t("sidebar.appName") || "ArtisanGully"}
              fill
              style={{ objectFit: "contain" }}
              unoptimized={true}
            />
          </div>

          {/* Title: hidden when collapsed, visible on hover */}
          <div className="overflow-hidden">
            <div
              className="whitespace-nowrap text-sm font-semibold text-stone-900
                         opacity-0 translate-x-[-6px] group-hover:opacity-100 group-hover:translate-x-0
                         transition-all duration-200"
            >
              {t("sidebar.appName")}
            </div>
            <div
              className="whitespace-nowrap text-xs text-stone-500
                         opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            >
              {t("sidebar.tagline")}
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="my-2 border-t border-stone-100 dark:border-stone-800" />

        {/* Nav */}
        <nav className="mt-2 flex-1 overflow-auto">
          <ul className="space-y-1">
            {features.map((feature) => {
              const Icon = feature.icon;
              const isActive = pathname === feature.path;

              return (
                <li key={feature.key}>
                  <Link
                    href={feature.path}
                    className={`
                      flex items-center gap-3 px-2 py-2 rounded-lg font-medium transition-all
                      ${isActive
                        ? "bg-amber-500 text-white shadow-md scale-[1.02]"
                        : "text-gray-700 dark:text-gray-300 hover:bg-amber-100 dark:hover:bg-gray-800 hover:scale-[1.01]"}
                    `}
                    title={t(feature.key)} // tooltip on collapsed state
                  >
                    <span
                      className={`flex items-center justify-center w-9 h-9 rounded ${
                        isActive ? "bg-amber-600 text-white" : ""
                      }`}
                    >
                      <Icon
                        size={18}
                        className={`${isActive ? "text-white" : "text-amber-700 dark:text-amber-400"}`}
                        aria-hidden="true"
                      />
                    </span>

                    {/* Label: hidden when collapsed, visible on hover/expand */}
                    <span
                      className="
                        overflow-hidden whitespace-nowrap
                        opacity-0 translate-x-[-6px]
                        group-hover:opacity-100 group-hover:translate-x-0
                        transition-all duration-200
                      "
                    >
                      {t(feature.key)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer / small help text (visible when expanded) */}
        <div className="mt-4 px-2">
          <div
            className="text-xs text-stone-500 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            aria-hidden={!Boolean(true)}
          >
            {t("sidebar.helpTitle")}
          </div>
          <div
            className="text-xxs text-stone-400 mt-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            aria-hidden={!Boolean(true)}
          >
            {t("sidebar.helpDesc")}
          </div>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
