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
} from "lucide-react";

const features = [
  { name: "Market Insights", path: "/artisan-assist", icon: LineChart },
  { name: "Challenges", path: "/artconnect/challenges", icon: Target },
  { name: "Inspiration Corner", path: "/inspiration-corner", icon: Lightbulb },
  { name: "Inventory", path: "/inventory", icon: Boxes },
  { name: "Post Creator", path: "/postCreator", icon: Edit3 },
  { name: "Government Schemes", path: "/schemes", icon: Flag },
  { name: "Todo", path: "/todo", icon: CheckCircle },
  { name: "Artisan Connect", path: "/artconnect/stories", icon: Users },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed w-64 h-screen bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 p-5 shadow-lg">
      <nav>
        <ul className="space-y-2">
          {features.map((feature) => {
            const Icon = feature.icon;
            const isActive = pathname === feature.path;

            return (
              <li key={feature.name}>
                <Link
                  href={feature.path}
                  className={`
                    flex items-center gap-3 px-4 py-2 rounded-lg font-medium transition-all 
                    ${
                      isActive
                        ? "bg-amber-500 text-white shadow-md scale-[1.02]"
                        : "text-gray-700 dark:text-gray-300 hover:bg-amber-100 dark:hover:bg-gray-800 hover:scale-[1.01]"
                    }
                  `}
                >
                  <Icon
                    size={20}
                    className={`${
                      isActive
                        ? "text-white"
                        : "text-amber-700 dark:text-amber-400"
                    }`}
                  />
                  {feature.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
