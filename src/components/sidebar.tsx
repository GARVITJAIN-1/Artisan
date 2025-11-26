 "use client";

import Link from "next/link";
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
  Calendar,
} from "lucide-react";
import { useLanguage } from "@/context/language-context";

export function Sidebar() {
  const pathname = usePathname();
  const { t } = useLanguage();

  // Features using translation keys
  const features = [
    {
      key: "sidebar.sourcingPricing",
      path: "/artisan-assist/sourcing-pricing",
      icon: LineChart,
    },
    {
      key: "sidebar.events",
      path: "/artisan-assist/events",
      icon: Calendar,
    },
    { key: "sidebar.postCreator", path: "/postCreator", icon: Edit3 },
    { key: "sidebar.governmentSchemes", path: "/schemes", icon: Flag },
    {
      key: "sidebar.inspirationCorner",
      path: "/inspiration-corner",
      icon: Lightbulb,
    },
    {
      key: "sidebar.artisanConnect",
      path: "/artconnect/stories",
      icon: Users,
    },
    { key: "sidebar.challenges", path: "/artconnect/challenges", icon: Target },
    { key: "sidebar.todo", path: "/todo", icon: CheckCircle },
    { key: "sidebar.inventory", path: "/inventory", icon: Boxes },

  ];

  return (
    <aside className="fixed w-64 h-screen bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 p-5 shadow-lg">
      <nav>
        <ul className="space-y-2">
          {features.map((feature) => {
            const Icon = feature.icon;
            const isActive = pathname === feature.path;

            return (
              <li key={feature.key}>
                <Link
                  href={feature.path}
                  className={`flex items-center gap-3 px-4 py-2 rounded-lg font-medium transition-all 
                    ${
                      isActive
                        ? "bg-amber-500 text-white shadow-md scale-[1.02]"
                        : "text-gray-700 dark:text-gray-300 hover:bg-amber-100 dark:hover:bg-gray-800 hover:scale-[1.01]"
                    }`}
                >
                  <Icon
                    size={20}
                    className={`${
                      isActive
                        ? "text-white"
                        : "text-amber-700 dark:text-amber-400"
                    }`}
                  />

                  {/* 👇 This is now multilingual */}
                  {t(feature.key)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
