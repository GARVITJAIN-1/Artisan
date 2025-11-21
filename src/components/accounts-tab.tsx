'use client';

import { useState, useEffect } from 'react';
import { db } from '@/firebase/firestore';
import { collection, getDocs, query, orderBy, where } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon } from 'lucide-react';
import { DateRange } from 'react-day-picker';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Line, Pie } from 'react-chartjs-2';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Tooltip, Legend);

export default function AccountsTab() {
  const [events, setEvents] = useState<any[]>([]);
  const [totalSales, setTotalSales] = useState(0);
  const [totalProfit, setTotalProfit] = useState(0);
  const [date, setDate] = useState<DateRange | undefined>();

  useEffect(() => {
    const fetchEvents = async () => {
      const baseQuery = collection(db, 'inventory_events');
      let eventsQuery;

      if (date?.from) {
        const startDate = date.from;
        const endDate = date.to || date.from;
        const endOfDay = new Date(endDate);
        endOfDay.setHours(23, 59, 59, 999);

        eventsQuery = query(
          baseQuery,
          orderBy('timestamp', 'desc'),
          where('timestamp', '>=', startDate),
          where('timestamp', '<=', endOfDay)
        );
      } else {
        eventsQuery = query(baseQuery, orderBy('timestamp', 'desc'));
      }

      const querySnapshot = await getDocs(eventsQuery);
      const eventsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      setEvents(eventsData);

      const sales = eventsData
        .filter(e => e.type === 'sell')
        .reduce((acc, curr) => acc + curr.sellingPrice * curr.quantity, 0);
      setTotalSales(sales);

      const profit = eventsData
        .filter(e => e.type === 'sell')
        .reduce((acc, curr) => acc + curr.profit, 0);
      setTotalProfit(profit);
    };

    fetchEvents();
  }, [date]);

  // 📈 Line chart data for Sales & Profit
  const lineLabels = events
    .filter(e => e.type === 'sell')
    .map(e => new Date(e.timestamp.seconds * 1000).toLocaleDateString())
    .reverse();

  const salesData = events
    .filter(e => e.type === 'sell')
    .map(e => e.sellingPrice * e.quantity)
    .reverse();

  const profitData = events
    .filter(e => e.type === 'sell')
    .map(e => e.profit)
    .reverse();

  const lineChartData = (label: string, data: number[]) => ({
    labels: lineLabels,
    datasets: [
      {
        label,
        data,
        borderColor: label === "Sales" ? "#3B82F6" : "#10B981",   // Blue / Green
        backgroundColor: label === "Sales"
          ? "rgba(59, 130, 246, 0.2)" 
          : "rgba(16, 185, 129, 0.2)", // Soft fill
        borderWidth: 2,
        tension: 0.3,
        fill: true,
        pointRadius: 3,
        pointBackgroundColor: label === "Sales" ? "#2563EB" : "#059669",
      },
    ],
    
  });

  // 🥧 Pie chart — Profit by product
  const pieLabels = [...new Set(events.filter(e => e.type === "sell").map(e => e.name))];
  const pieValues = pieLabels.map(label =>
    events
      .filter(e => e.name === label)
      .reduce((acc, curr) => acc + curr.profit, 0)
  );

  const pieChartData = {
    labels: pieLabels,
    datasets: [
      {
        data: pieValues,
        backgroundColor: [
          "#3B82F6", // blue
          "#F97316", // orange
          "#10B981", // green
          "#E11D48", // rose
          "#8B5CF6", // violet
          "#F59E0B", // amber
          "#06B6D4", // cyan
        ],
        borderColor: "#ffffff",
        borderWidth: 2,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Accounts Dashboard</CardTitle>
        </CardHeader>
        <CardContent>

          {/* Filters */}
          <div className="flex items-center space-x-2 mb-5">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="date"
                  variant="outline"
                  className={cn("w-[300px] justify-start text-left font-normal", !date && "text-muted-foreground")}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date?.from ? (
                    date.to ? `${format(date.from, "LLL dd, y")} - ${format(date.to, "LLL dd, y")}`
                    : format(date.from, "LLL dd, y")
                  ) : (
                    <span>Pick a date range</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="range"
                  selected={date}
                  onSelect={setDate}
                  numberOfMonths={2}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            <Button variant="outline" onClick={() => setDate(undefined)}>Reset</Button>
          </div>

          {/* Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Total Sales</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">₹{totalSales.toFixed(2)}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Total Profit</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">₹{totalProfit.toFixed(2)}</p>
              </CardContent>
            </Card>
          </div>

          {/* Graphs */}
          <div className="grid grid-cols-2 gap-6 mt-6">
            <Card>
              <CardHeader><CardTitle>Sales Trend</CardTitle></CardHeader>
              <CardContent>
                <Line data={lineChartData("Sales", salesData)} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Profit Trend</CardTitle></CardHeader>
              <CardContent>
                <Line data={lineChartData("Profit", profitData)} />
              </CardContent>
            </Card>
          </div>

          {/* Pie Chart */}
          <Card className="mt-6">
            <CardHeader><CardTitle>Profit by Product</CardTitle></CardHeader>
            <CardContent className="w-[40%] mx-auto">
              <Pie data={pieChartData} />
            </CardContent>
          </Card>

          {/* Recent Sales */}
          <h3 className="text-lg font-semibold mt-8 mb-3">Recent Sales</h3>

          <div className="space-y-3">
            {events
              .filter(event => event.type === "sell")
              .map(event => (
                <Card key={event.id} className="border shadow-sm">
                  <CardContent className="py-3">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-semibold text-base">{event.name || "Unnamed Product"}</p>
                        <p className="text-sm text-muted-foreground">
                          Sold on: {new Date(event.timestamp.seconds * 1000).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-sm">
                          Qty: <span className="font-semibold">{event.quantity}</span>
                        </p>
                        <p className="text-sm">
                          Profit: <span className="font-bold text-green-600">₹{event.profit.toFixed(2)}</span>
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
          </div>

        </CardContent>
      </Card>
    </div>
  );
}
