'use client';

import { useState, useEffect, useMemo } from 'react';
import { db } from '@/firebase/firestore';
import { collection, getDocs, query, orderBy, where } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon, BarChart3, CheckCircle, Package, TrendingUp, Percent, ArrowUpRight, ArrowDownRight, IndianRupee } from 'lucide-react';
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

/**
 * AccountsTab — upgraded with:
 * - Month dropdown (last 24 months)
 * - Date range picker (month overrides range)
 * - Monthly summary, Performance overview, Top products, Full rankings
 */

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
}
function endOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}
function startOfDay(d: Date) {
  const dd = new Date(d);
  dd.setHours(0, 0, 0, 0);
  return dd;
}
function endOfDay(d: Date) {
  const dd = new Date(d);
  dd.setHours(23, 59, 59, 999);
  return dd;
}

export default function AccountsTab() {
  const [events, setEvents] = useState<any[]>([]);
  const [totalSales, setTotalSales] = useState(0);
  const [totalProfit, setTotalProfit] = useState(0);
  const [date, setDate] = useState<DateRange | undefined>();
  const [selectedMonth, setSelectedMonth] = useState<Date | null>(null); // month dropdown selection
  const [availableMonths, setAvailableMonths] = useState<Date[]>([]);

  // UI: last 24 months dropdown
  useEffect(() => {
    const months: Date[] = [];
    const now = new Date();
    for (let i = 0; i < 24; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(d);
    }
    setAvailableMonths(months);
  }, []);

  // Fetch events depending on selectedMonth or date range (month overrides range)
  useEffect(() => {
    const fetchEvents = async () => {
      const baseQuery = collection(db, 'inventory_events');

      let start: Date | undefined;
      let end: Date | undefined;

      if (selectedMonth) {
        start = startOfMonth(selectedMonth);
        end = endOfMonth(selectedMonth);
      } else if (date?.from) {
        start = startOfDay(date.from);
        end = date.to ? endOfDay(date.to) : endOfDay(date.from);
      } else {
        // if nothing selected, fetch recent events (last 90 days) to avoid huge reads
        const fallbackEnd = new Date();
        const fallbackStart = new Date();
        fallbackStart.setDate(fallbackStart.getDate() - 90);
        start = fallbackStart;
        end = fallbackEnd;
      }

      // Build Firestore query
      const eventsQuery = query(baseQuery, orderBy('timestamp', 'desc'), where('timestamp', '>=', start), where('timestamp', '<=', end));
      const querySnapshot = await getDocs(eventsQuery);
      const eventsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      setEvents(eventsData);

      // Summaries
      const sales = eventsData
        .filter((e: any) => e.type === 'sell')
        .reduce((acc: number, curr: any) => acc + (Number(curr.sellingPrice ?? 0) * Number(curr.quantity ?? 0)), 0);
      setTotalSales(sales);

      const profit = eventsData
        .filter((e: any) => e.type === 'sell')
        .reduce((acc: number, curr: any) => acc + (Number(curr.profit ?? 0)), 0);
      setTotalProfit(profit);
    };

    // run
    fetchEvents().catch(err => console.error('fetchEvents error', err));
  }, [selectedMonth, date]);

  // For growth calculation: fetch previous month events when a month is selected
  const [prevMonthEvents, setPrevMonthEvents] = useState<any[] | null>(null);
  useEffect(() => {
    if (!selectedMonth) {
      setPrevMonthEvents(null);
      return;
    }

    const fetchPrev = async () => {
      const prev = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 1, 1);
      const start = startOfMonth(prev);
      const end = endOfMonth(prev);

      const baseQuery = collection(db, 'inventory_events');
      const q = query(baseQuery, orderBy('timestamp', 'desc'), where('timestamp', '>=', start), where('timestamp', '<=', end));
      const snap = await getDocs(q);
      setPrevMonthEvents(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    };

    fetchPrev().catch(err => {
      console.error('fetchPrev error', err);
      setPrevMonthEvents(null);
    });
  }, [selectedMonth]);

  // Derived metrics (monthly summary + performance)
  const totalOrders = useMemo(() => events.filter(e => e.type === 'sell').length, [events]);
  const unitsSold = useMemo(() => events.filter(e => e.type === 'sell').reduce((s, e) => s + (Number(e.quantity ?? 0)), 0), [events]);
  const avgOrderValue = totalOrders ? totalSales / totalOrders : 0;
  const unitsPerOrder = totalOrders ? unitsSold / totalOrders : 0;
  const revenuePerUnit = unitsSold ? totalSales / unitsSold : 0;

  // Performance overview
  const totalEvents = events.length;
  const completedOrders = totalOrders; // events of type 'sell'

  // Product-level aggregates for top products & rankings
  const productStats = useMemo(() => {
    const byProduct: Record<string, { name: string; revenue: number; units: number; orders: number; profit: number }> = {};

    for (const e of events.filter(ev => ev.type === 'sell')) {
      const name = e.name ?? 'Unnamed Product';
      if (!byProduct[name]) byProduct[name] = { name, revenue: 0, units: 0, orders: 0, profit: 0 };
      byProduct[name].revenue += Number(e.sellingPrice ?? 0) * Number(e.quantity ?? 0);
      byProduct[name].units += Number(e.quantity ?? 0);
      byProduct[name].orders += 1;
      byProduct[name].profit += Number(e.profit ?? 0);
    }

    const arr = Object.values(byProduct).sort((a, b) => b.revenue - a.revenue);
    return arr;
  }, [events]);

  // Market share: revenue / totalSales (guard)
  const topProducts = productStats.slice(0, 3);

  // Growth calculation for each top product vs previous month (if prevMonthEvents is available)
  const productGrowth = (productName: string) => {
    if (!prevMonthEvents) return 0;
    const thisRev = events.filter(e => e.type === 'sell' && e.name === productName).reduce((s, e) => s + Number(e.sellingPrice ?? 0) * Number(e.quantity ?? 0), 0);
    const prevRev = prevMonthEvents.filter(e => e.type === 'sell' && e.name === productName).reduce((s, e) => s + Number(e.sellingPrice ?? 0) * Number(e.quantity ?? 0), 0);
    if (prevRev === 0) return thisRev === 0 ? 0 : 100;
    return ((thisRev - prevRev) / prevRev) * 100;
  };

  // Charts data (same as before but reflect filters)
  const lineLabels = events
    .filter(e => e.type === 'sell')
    .map(e => {
      // timestamp might be either seconds (Firestore Timestamp) or Date
      const ts = e.timestamp?.seconds ? new Date(e.timestamp.seconds * 1000) : new Date(e.timestamp);
      return ts.toLocaleDateString();
    })
    .reverse();

  const salesData = events
    .filter(e => e.type === 'sell')
    .map(e => Number(e.sellingPrice ?? 0) * Number(e.quantity ?? 0))
    .reverse();

  const profitData = events
    .filter(e => e.type === 'sell')
    .map(e => Number(e.profit ?? 0))
    .reverse();

  const lineChartData = (label: string, data: number[]) => ({
    labels: lineLabels,
    datasets: [
      {
        label,
        data,
        borderColor: label === 'Sales' ? '#3B82F6' : '#10B981',
        backgroundColor: label === 'Sales' ? 'rgba(59, 130, 246, 0.15)' : 'rgba(16, 185, 129, 0.15)',
        borderWidth: 2,
        tension: 0.3,
        fill: true,
        pointRadius: 3,
      },
    ],
  });

  // Pie chart: profit by product
  const pieLabels = [...new Set(events.filter(e => e.type === 'sell').map(e => e.name || 'Unnamed'))];
  const pieValues = pieLabels.map(label => events.filter(e => e.type === 'sell' && (e.name ?? 'Unnamed') === label).reduce((acc, curr) => acc + Number(curr.profit ?? 0), 0));
  const pieChartData = {
    labels: pieLabels,
    datasets: [
      {
        data: pieValues,
        backgroundColor: ['#3B82F6', '#F97316', '#10B981', '#E11D48', '#8B5CF6', '#F59E0B', '#06B6D4'],
        borderColor: '#ffffff',
        borderWidth: 1,
      },
    ],
  };

  // Helper to format INR with commas
  const formatINR = (value: number) => {
    return value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Accounts Dashboard</CardTitle>
        </CardHeader>
        <CardContent>

          {/* Controls: Month dropdown + Date range (month overrides range) */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-4 mb-6">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium mr-2">Select Month</label>
              <select
                value={selectedMonth ? selectedMonth.toISOString() : ''}
                onChange={(e) => {
                  if (!e.target.value) {
                    setSelectedMonth(null);
                  } else {
                    setSelectedMonth(new Date(e.target.value));
                  }
                }}
                className="border rounded px-3 py-1"
              >
                <option value="">-- All / Range --</option>
                {availableMonths.map((m) => (
                  <option key={m.toISOString()} value={m.toISOString()}>
                    {format(m, 'LLLL yyyy')}
                  </option>
                ))}
              </select>
              <Button variant="outline" onClick={() => setSelectedMonth(null)}>Clear Month</Button>
            </div>

            {/* Date range picker (still available; month overrides if set) */}
            <div className="flex items-center gap-2 mt-3 sm:mt-0">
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
                    onSelect={(d) => {
                      setDate(d as DateRange | undefined);
                      // if user picks a range, clear month selection so range applies
                      setSelectedMonth(null);
                    }}
                    numberOfMonths={2}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>

              <Button variant="outline" onClick={() => { setDate(undefined); setSelectedMonth(null); }}>Reset</Button>
            </div>
          </div>

          {/* 1) Monthly Summary (top row) */}
          <h3 className="text-lg font-semibold mb-3">Monthly Summary</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">

            {/* Total Revenue */}
            <Card className="bg-gradient-to-br from-green-100 to-green-200 border-0 shadow-md">
              <CardContent className="pt-5">
                <p className="text-sm font-medium text-green-800">
                  Total Revenue {selectedMonth ? `(${format(selectedMonth, "LLLL yyyy")})` : ""}
                </p>
                <div className="flex items-center gap-1 text-3xl font-bold text-green-900 mt-1">
                  <IndianRupee className="h-5 w-5" />
                  {formatINR(totalSales)}
                </div>
                <p className="text-xs text-green-700 mt-1">This selection</p>
              </CardContent>
            </Card>

            {/* Total Orders */}
            <Card className="bg-gradient-to-br from-blue-100 to-blue-200 border-0 shadow-md">
              <CardContent className="pt-5">
                <p className="text-sm font-medium text-blue-800">Total Orders</p>
                <p className="text-3xl font-bold text-blue-900 mt-1">{totalOrders}</p>
                <p className="text-xs text-blue-700 mt-1">{unitsSold} units sold</p>
              </CardContent>
            </Card>

            {/* Units Sold */}
            <Card className="bg-gradient-to-br from-orange-100 to-orange-200 border-0 shadow-md">
              <CardContent className="pt-5">
                <p className="text-sm font-medium text-orange-800">Units Sold</p>
                <p className="text-3xl font-bold text-orange-900 mt-1">{unitsSold}</p>
                <p className="text-xs text-orange-700 mt-1">{totalOrders} orders</p>
              </CardContent>
            </Card>

            {/* Avg Order Value */}
            <Card className="bg-gradient-to-br from-purple-100 to-purple-200 border-0 shadow-md">
              <CardContent className="pt-5">
                <p className="text-sm font-medium text-purple-800">Avg Order Value</p>
                <div className="flex items-center gap-1 text-3xl font-bold text-purple-900 mt-1">
                  <IndianRupee className="h-5 w-5" />
                  {formatINR(avgOrderValue)}
                </div>
                <p className="text-xs text-purple-700 mt-1">Per transaction</p>
              </CardContent>
            </Card>

            {/* Units / Order */}
            <Card className="bg-gradient-to-br from-teal-100 to-teal-200 border-0 shadow-md">
              <CardContent className="pt-5">
                <p className="text-sm font-medium text-teal-800">Units / Order</p>
                <p className="text-3xl font-bold text-teal-900 mt-1">{unitsPerOrder.toFixed(2)}</p>
                <p className="text-xs text-teal-700 mt-1">Average</p>
              </CardContent>
            </Card>

            {/* Revenue / Unit */}
            <Card className="bg-gradient-to-br from-yellow-100 to-yellow-200 border-0 shadow-md">
              <CardContent className="pt-5">
                <p className="text-sm font-medium text-yellow-800">Revenue / Unit</p>
                <p className="text-3xl font-bold text-yellow-900 mt-1 flex items-center gap-1">
                  <IndianRupee className="h-6 w-6 text-yellow-900" />
                  {formatINR(revenuePerUnit)}
                </p>
                <p className="text-xs text-yellow-700 mt-1">Average</p>
              </CardContent>
            </Card>

          </div>


          {/* 2) Performance Overview */}
          <div className="mb-6">
            {/* 🌟 Performance Overview */}
            <h3 className="text-lg font-semibold mb-3">Performance Overview</h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">

              {/* Total Events */}
              <Card className="bg-gradient-to-br from-indigo-100 to-indigo-200 border-0 shadow-md">
                <CardContent className="pt-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-sm font-medium text-indigo-800">Total Events</p>
                      <p className="text-3xl font-bold text-indigo-900 mt-1">{totalEvents}</p>
                    </div>
                    <BarChart3 className="h-6 w-6 text-indigo-700" />
                  </div>
                  <p className="text-xs text-indigo-700 mt-2">All activity logs</p>
                </CardContent>
              </Card>

              {/* Completed Orders */}
              <Card className="bg-gradient-to-br from-emerald-100 to-emerald-200 border-0 shadow-md">
                <CardContent className="pt-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-sm font-medium text-emerald-800">Completed Orders</p>
                      <p className="text-3xl font-bold text-emerald-900 mt-1">{completedOrders}</p>
                    </div>
                    <CheckCircle className="h-6 w-6 text-emerald-700" />
                  </div>
                  <p className="text-xs text-emerald-700 mt-2">Successful sales</p>
                </CardContent>
              </Card>

              {/* Units Sold */}
              <Card className="bg-gradient-to-br from-amber-100 to-amber-200 border-0 shadow-md">
                <CardContent className="pt-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-sm font-medium text-amber-800">Units Sold</p>
                      <p className="text-3xl font-bold text-amber-900 mt-1">{unitsSold}</p>
                    </div>
                    <Package className="h-6 w-6 text-amber-700" />
                  </div>
                  <p className="text-xs text-amber-700 mt-2">{completedOrders} orders</p>
                </CardContent>
              </Card>

            </div>

          </div>

          {/* 3) Top Products (cards) */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold mb-3">Top Products</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {topProducts.length === 0 && <p className="text-sm text-muted-foreground">No sales in this period.</p>}
              {topProducts.map((p, idx) => {
                const marketShare = totalSales ? (p.revenue / (totalSales || 1)) * 100 : 0;
                const growth = productGrowth(p.name);
                return (
                  <Card key={p.name} className="p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-sm text-muted-foreground">Top {idx + 1}</div>
                        <div className="font-semibold text-lg">{p.name}</div>
                        <div className="text-sm text-muted-foreground">{p.units} units • {p.orders} orders</div>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center justify-end gap-1 text-lg font-bold text-green-700">
                          <IndianRupee className="h-5 w-5" />
                          {formatINR(p.revenue)}
                        </div>
                        <div className="text-sm text-muted-foreground">{marketShare.toFixed(1)}% share</div>
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="flex items-center justify-between text-sm text-muted-foreground">
                        <div>Growth</div>
                        <div>{growth >= 0 ? `+${growth.toFixed(1)}%` : `${growth.toFixed(1)}%`}</div>
                      </div>
                      <div className="w-full h-2 bg-gray-200 rounded mt-2 relative">
                        <div style={{ width: `${Math.min(Math.max(marketShare, 0), 100)}%` }} className="h-2 rounded bg-gradient-to-r from-indigo-500 to-rose-400" />
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* 4) Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle>Sales Trend</CardTitle></CardHeader>
              <CardContent>
                <Line data={lineChartData('Sales', salesData)} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Profit Trend</CardTitle></CardHeader>
              <CardContent>
                <Line data={lineChartData('Profit', profitData)} />
              </CardContent>
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader><CardTitle>Profit by Product</CardTitle></CardHeader>
            <CardContent className="w-[40%] mx-auto">
              <Pie data={pieChartData} />
            </CardContent>
          </Card>

          {/* 🌿 Complete Product Rankings */}
          <div className="mt-8">
            <h3 className="text-lg font-semibold mb-4">Complete Product Rankings</h3>

            <div className="space-y-3">
              {productStats.length === 0 && (
                <p className="text-sm text-muted-foreground">No sales to show.</p>
              )}

              {productStats.map((p, index) => {
                const share = totalSales ? (p.revenue / totalSales) * 100 : 0;
                const margin = p.revenue ? (p.profit / p.revenue) * 100 : 0;
                const growth = productGrowth(p.name);

                return (
                  <Card
                    key={p.name}
                    className="border border-gray-200 shadow-sm hover:shadow-md transition-all rounded-xl p-4"
                  >
                    <div className="flex justify-between items-center">

                      {/* Left Section: Rank & Product */}
                      <div className="flex items-start gap-4">
                        {/* Rank Badge */}
                        <div className="flex items-center justify-center h-10 w-10 rounded-full bg-gray-100 font-semibold text-gray-700 text-sm">
                          #{index + 1}
                        </div>

                        {/* Product Info */}
                        <div>
                          <p className="font-semibold text-base">{p.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {p.units} units • {p.orders} orders
                          </p>
                        </div>
                      </div>

                      {/* Right Stats Section */}
                      <div className="flex items-center gap-8 text-right">

                        {/* Revenue */}
                        <div>
                          <p className="text-xs text-gray-500 flex items-center gap-1 justify-end">
                            <TrendingUp className="h-3 w-3 text-green-600" /> Revenue
                          </p>
                          <div className="flex items-center gap-1 justify-end font-semibold text-green-700">
                            <IndianRupee className="h-5 w-5" />
                            {formatINR(p.revenue)}
                          </div>

                        </div>

                        {/* Margin */}
                        <div>
                          <p className="text-xs text-gray-500 flex items-center gap-1 justify-end">
                            <Percent className="h-3 w-3 text-blue-600" /> Margin
                          </p>
                          <p className="font-semibold text-blue-700">
                            {margin.toFixed(1)}%
                          </p>
                        </div>

                        {/* Growth */}
                        <div>
                          <p className="text-xs text-gray-500 flex items-center gap-1 justify-end">
                            {growth >= 0 ? (
                              <ArrowUpRight className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <ArrowDownRight className="h-3 w-3 text-red-500" />
                            )}
                            Growth
                          </p>
                          <p
                            className={`font-semibold ${growth >= 0 ? "text-emerald-700" : "text-red-700"
                              }`}
                          >
                            {growth.toFixed(1)}%
                          </p>
                        </div>

                        {/* Share */}
                        <div>
                          <p className="text-xs text-gray-500 flex items-center gap-1 justify-end">
                            <TrendingUp className="h-3 w-3 text-purple-600" /> Share
                          </p>
                          <p className="font-semibold text-purple-700">
                            {share.toFixed(1)}%
                          </p>
                        </div>

                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>


          {/* Recent Sales (compact) */}
          <h3 className="text-lg font-semibold mt-8 mb-3">Recent Sales</h3>
          <div className="space-y-3">
            {events
              .filter(event => event.type === 'sell')
              .map(event => (
                <Card key={event.id} className="border shadow-sm">
                  <CardContent className="py-3">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-semibold text-base">{event.name || 'Unnamed Product'}</p>
                        <p className="text-sm text-muted-foreground">
                          Sold on: {event.timestamp?.seconds ? new Date(event.timestamp.seconds * 1000).toLocaleDateString() : new Date(event.timestamp).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="text-right">
                        {/* Quantity */}
                        <p className="text-sm">
                          Qty: <span className="font-semibold">{event.quantity}</span>
                        </p>

                        {/* Total */}
                        <p className="text-sm flex items-center justify-end gap-1">
                          Total:
                          <span className="font-semibold flex items-center">
                            <IndianRupee className="h-4 w-4" />
                            {formatINR(Number(event.sellingPrice ?? 0) * Number(event.quantity ?? 0))}
                          </span>
                        </p>

                        {/* Profit */}
                        <p className="text-sm flex items-center justify-end gap-1">
                          Profit:
                          <span className="font-bold text-green-600 flex items-center">
                            <IndianRupee className="h-4 w-4" />
                            {formatINR(Number(event.profit ?? 0))}
                          </span>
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
