import React, { useState, useEffect } from 'react';
import { API_ENDPOINTS } from './config.js';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Paper,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Tabs,
  Tab,
  Alert,
  Button,
  CircularProgress,
  Fade
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  Remove,
  Timeline,
  ShowChart,
  Analytics
} from '@mui/icons-material';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Brush
} from 'recharts';
import { useParams } from 'react-router-dom';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

const PriceAnalytics = () => {
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [priceHistory, setPriceHistory] = useState([]);
  const [tabValue, setTabValue] = useState(0);
  const [timeRange, setTimeRange] = useState('1w');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const { productId } = useParams();

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    if (selectedProduct) fetchPriceHistory(selectedProduct.id);
    // eslint-disable-next-line
  }, [selectedProduct]);

  useEffect(() => {
    // If productId is present, auto-select that product
    if (productId && products.length > 0) {
      const found = products.find(p => String(p.id) === String(productId));
      if (found && (!selectedProduct || selectedProduct.id !== found.id)) {
        setSelectedProduct(found);
      }
    }
  }, [productId, products]);

  // Auto-refresh when component mounts to ensure latest data
  useEffect(() => {
    const autoRefresh = async () => {
      if (selectedProduct) {
        await fetchPriceHistory(selectedProduct.id);
      }
    };
    autoRefresh();
  }, [selectedProduct]);

  // Refresh data when window gains focus (user returns from table view)
  useEffect(() => {
    const handleFocus = async () => {
      if (selectedProduct && !loadingHistory) {
        await fetchPriceHistory(selectedProduct.id);
      }
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [selectedProduct, loadingHistory]);

  const fetchProducts = async () => {
    try {
      // Add cache busting parameter to ensure fresh data
      const timestamp = new Date().getTime();
      const res = await fetch(`${API_ENDPOINTS.PRODUCTS}?_t=${timestamp}`);
      const data = await res.json();
      setProducts(data);
      // If productId is present, select that product, else default
      if (productId) {
        const found = data.find(p => String(p.id) === String(productId));
        if (found) setSelectedProduct(found);
      } else if (!selectedProduct && data.length > 0) {
        setSelectedProduct(data[0]);
      }
    } catch (error) {
      setProducts([]);
    }
  };

  const fetchPriceHistory = async (productId) => {
    setLoadingHistory(true);
    try {
      // Add cache busting parameter to ensure fresh data
      const timestamp = new Date().getTime();
      const res = await fetch(`${API_ENDPOINTS.PRODUCT_PRICE_HISTORY(productId)}?_t=${timestamp}`);
      let history = await res.json();
      history = history.map(h => {
        const raw = h.changedAt ? String(h.changedAt).trim() : '';
        const dateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        const changed = dateOnly
          ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
          : (raw ? new Date(raw) : null);
        const date = changed && !Number.isNaN(changed.getTime())
          ? `${changed.getFullYear()}-${String(changed.getMonth() + 1).padStart(2, '0')}-${String(changed.getDate()).padStart(2, '0')}`
          : '';
        return { ...h, changedAt: raw || h.changedAt, date, price: h.price };
      }).filter(h => h.date).sort((a, b) => new Date(a.changedAt) - new Date(b.changedAt));
      setPriceHistory(history);
    } catch (error) {
      setPriceHistory([]);
    }
    setLoadingHistory(false);
  };

  const calculatePriceChange = () => {
    if (priceHistory.length < 2) return { change: 0, percentage: 0, trend: 'neutral' };
    const current = priceHistory[priceHistory.length - 1].price;
    const prev = priceHistory[priceHistory.length - 2].price;
    const change = current - prev;
    const percentage = prev > 0 ? (change / prev) * 100 : 0;
    return {
      change: Math.round(change * 100) / 100,
      percentage: Math.round(percentage * 100) / 100,
      trend: change > 0 ? 'up' : change < 0 ? 'down' : 'neutral'
    };
  };

  const calculateStats = () => {
    if (priceHistory.length === 0) return {};
    const prices = priceHistory.map(h => h.price);
    const maxPrice = Math.max(...prices);
    const minPrice = Math.min(...prices);
    const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
    return {
      maxPrice: Math.round(maxPrice * 100) / 100,
      minPrice: Math.round(minPrice * 100) / 100,
      avgPrice: Math.round(avgPrice * 100) / 100
    };
  };

  const priceChange = calculatePriceChange();
  const stats = calculateStats();

  const getTrendIcon = (trend) => {
    switch (trend) {
      case 'up': return <TrendingUp color="success" />;
      case 'down': return <TrendingDown color="error" />;
      default: return <Remove color="disabled" />;
    }
  };

  const getTrendColor = (trend) => {
    switch (trend) {
      case 'up': return 'success.main';
      case 'down': return 'error.main';
      default: return 'text.secondary';
    }
  };

  const rangeOptions = [
    { label: '1D', value: '1d' },
    { label: '1W', value: '1w' },
    { label: '1M', value: '1m' },
    { label: '3M', value: '3m' },
    { label: '1Y', value: '1y' },
    { label: 'All', value: 'all' }
  ];

  const formatPriceChangedAt = (value) => {
    if (!value) return '';
    const raw = String(value).trim();
    const dateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const date = dateOnly
      ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
      : new Date(raw);
    if (Number.isNaN(date.getTime())) return raw;
    if (dateOnly) return date.toLocaleDateString('en-GB');
    return date.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const toDateKey = (value) => {
    const date = value instanceof Date ? value : new Date(value);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  const getRangeStart = (range) => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    if (range === '1d') return start;
    if (range === '1w') start.setDate(start.getDate() - 6);
    else if (range === '1m') start.setMonth(start.getMonth() - 1);
    else if (range === '3m') start.setMonth(start.getMonth() - 3);
    else if (range === '1y') start.setFullYear(start.getFullYear() - 1);
    return start;
  };

  // Export chart as image or PDF
  const handleExport = async (type = 'image') => {
    const chartNode = document.getElementById('price-chart-container');
    if (!chartNode) return;
    const canvas = await html2canvas(chartNode, { backgroundColor: null, scale: 2 });
    if (type === 'image') {
      const link = document.createElement('a');
      link.download = `price_chart_${selectedProduct?.id || 'product'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } else if (type === 'pdf') {
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth - 40;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 20, 40, imgWidth, imgHeight);
      pdf.save(`price_chart_${selectedProduct?.id || 'product'}.pdf`);
    }
  };

  // Modern, glassy tooltip
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <Box sx={{
          background: 'rgba(255,255,255,0.85)',
          boxShadow: '0 4px 24px 0 rgba(46,125,50,0.10)',
          borderRadius: 3,
          px: 2.5,
          py: 1.5,
          minWidth: 120,
          border: '1px solid #e0e0e0',
          backdropFilter: 'blur(4px)',
        }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#2E7D32', mb: 0.5 }}>{label}</Typography>
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#222' }}>₹{payload[0].value}</Typography>
        </Box>
      );
    }
    return null;
  };

  const formatClock = (value) => new Date(value).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit'
  });

  // Fill every day in the selected range, and keep each price change from that day.
  const buildContinuousChartData = () => {
    const sorted = [...priceHistory].sort(
      (a, b) => new Date(a.changedAt) - new Date(b.changedAt)
    );

    if (timeRange === '1d') {
      const todayKey = toDateKey(new Date());
      const beforeToday = sorted.filter((entry) => entry.date < todayKey);
      const todayChanges = sorted.filter((entry) => entry.date === todayKey);
      const carriedPrice = beforeToday.length
        ? Number(beforeToday[beforeToday.length - 1].price)
        : Number(sorted[0]?.price ?? selectedProduct?.price ?? 0);
      const points = [];
      if (beforeToday.length || !todayChanges.length) {
        const open = new Date();
        open.setHours(0, 0, 0, 0);
        points.push({
          date: formatClock(open),
          price: carriedPrice,
          key: `${todayKey}-open`
        });
      }
      todayChanges.forEach((change, index) => {
        points.push({
          date: formatClock(change.changedAt),
          price: Number(change.price),
          key: `${todayKey}-${index}`
        });
      });
      if (points.length < 2) {
        points.push({
          date: formatClock(new Date()),
          price: points[0]?.price ?? carriedPrice,
          key: `${todayKey}-now`
        });
      }
      return points;
    }

    const end = new Date();
    end.setHours(0, 0, 0, 0);
    let start = timeRange === 'all'
      ? (sorted[0] ? new Date(sorted[0].changedAt) : new Date(end))
      : getRangeStart(timeRange);
    start.setHours(0, 0, 0, 0);
    if (start > end) start = new Date(end);

    const startKey = toDateKey(start);
    const byDate = {};
    sorted.forEach((entry) => {
      if (!byDate[entry.date]) byDate[entry.date] = [];
      byDate[entry.date].push(entry);
    });

    const beforeRange = sorted.filter((entry) => entry.date < startKey);
    let lastPrice = beforeRange.length
      ? Number(beforeRange[beforeRange.length - 1].price)
      : Number(sorted[0]?.price ?? selectedProduct?.price ?? 0);

    const points = [];
    const cursor = new Date(start);
    while (cursor <= end) {
      const key = toDateKey(cursor);
      const changes = (byDate[key] || []).slice().sort(
        (a, b) => new Date(a.changedAt) - new Date(b.changedAt)
      );
      if (!changes.length) {
        points.push({
          date: cursor.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          price: lastPrice
        });
      } else {
        changes.forEach((change, index) => {
          lastPrice = Number(change.price);
          const when = new Date(change.changedAt);
          points.push({
            date: changes.length > 1
              ? when.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })
              : when.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            price: lastPrice,
            key: `${key}-${index}`
          });
        });
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    return points;
  };

  if (loadingHistory && !selectedProduct) {
    return (
      <Box sx={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <CircularProgress size={64} thickness={4} color="primary" />
      </Box>
    );
  }

  return (
    <Fade in timeout={600}>
      <Box sx={{ minHeight: '100vh', backgroundColor: 'background.default', pt: { xs: 2, md: 3 } }}>
        <Box sx={{ py: 1, px: { xs: 2, sm: 4, md: 6, lg: 8 } }}>
          <Box sx={{ textAlign: 'center', mb: 3 }}>
            <Typography
              variant="h4"
              sx={{
                fontWeight: 700,
                color: 'primary.main',
                letterSpacing: '0.2px',
                fontSize: { xs: '1.6rem', md: '2rem' }
              }}
            >
              Market Analytics
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.75 }}>
              Analyze product price trends and history.
            </Typography>
          </Box>

          {/* Product Selector */}
          {!productId && (
            <Paper elevation={2} sx={{ p: 3, mb: 4 }}>
              <Grid container spacing={3} alignItems="center">
                <Grid span={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Select Product</InputLabel>
                    <Select
                      value={selectedProduct?.id || ''}
                      onChange={(e) => {
                        const product = products.find(p => p.id === e.target.value);
                        setSelectedProduct(product);
                      }}
                      label="Select Product"
                    >
                      {products.map((product) => (
                        <MenuItem key={product.id} value={product.id}>
                          {typeof product.name === 'object' ? product.name.en : product.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              </Grid>
            </Paper>
          )}

          {selectedProduct && (
            <>
              {/* Price Overview Card */}
              <Card sx={{ mb: 4, boxShadow: 3 }}>
                <CardContent sx={{ p: 4 }}>
                  <Grid container spacing={3} alignItems="center">
                    <Grid span={12} md={5}>
                      <Typography variant="h4" gutterBottom sx={{ fontWeight: 'bold' }}>
                        {typeof selectedProduct.name === 'object' ? selectedProduct.name.en : selectedProduct.name}
                      </Typography>
                      <Typography variant="h2" sx={{
                        fontWeight: 'bold',
                        color: getTrendColor(priceChange.trend),
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2
                      }}>
                        ₹{priceHistory[priceHistory.length - 1]?.price || selectedProduct.price}
                        {getTrendIcon(priceChange.trend)}
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 2 }}>
                        <Chip
                          label={`${priceChange.trend === 'up' ? '+' : ''}₹${priceChange.change}`}
                          color={priceChange.trend === 'up' ? 'success' : priceChange.trend === 'down' ? 'error' : 'default'}
                          variant="outlined"
                        />
                        <Chip
                          label={`${priceChange.trend === 'up' ? '+' : ''}${priceChange.percentage}%`}
                          color={priceChange.trend === 'up' ? 'success' : priceChange.trend === 'down' ? 'error' : 'default'}
                        />
                      </Box>
                    </Grid>
                    <Grid span={12} md={7}>
                      <Grid container spacing={2}>
                        <Grid span={12} sm={4}>
                          <Card sx={{ bgcolor: '#e8f5e8' }}>
                            <CardContent sx={{ textAlign: 'center', py: 2 }}>
                              <Typography variant="h6" color="success.main" sx={{ fontWeight: 'bold' }}>
                                ₹{stats.maxPrice}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Highest Price
                              </Typography>
                            </CardContent>
                          </Card>
                        </Grid>
                        <Grid span={12} sm={4}>
                          <Card sx={{ bgcolor: '#ffebee' }}>
                            <CardContent sx={{ textAlign: 'center', py: 2 }}>
                              <Typography variant="h6" color="error.main" sx={{ fontWeight: 'bold' }}>
                                ₹{stats.minPrice}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Lowest Price
                              </Typography>
                            </CardContent>
                          </Card>
                        </Grid>
                        <Grid span={12} sm={4}>
                          <Card sx={{ bgcolor: '#e3f2fd' }}>
                            <CardContent sx={{ textAlign: 'center', py: 2 }}>
                              <Typography variant="h6" color="primary.main" sx={{ fontWeight: 'bold' }}>
                                ₹{stats.avgPrice}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Average Price
                              </Typography>
                            </CardContent>
                          </Card>
                        </Grid>
                      </Grid>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>

              {/* Tabs */}
              <Paper elevation={3} sx={{ borderRadius: 3, overflow: 'hidden', mb: 4, width: '100%' }}>
                <Tabs
                  value={tabValue}
                  onChange={(e, newValue) => setTabValue(newValue)}
                  indicatorColor="primary"
                  textColor="primary"
                  sx={{
                    borderBottom: 1,
                    borderColor: 'divider',
                    backgroundColor: 'white',
                    width: '100%'
                  }}
                >
                  <Tab
                    label="Price Chart"
                    icon={<ShowChart />}
                    sx={{
                      py: 2,
                      px: 3,
                      fontWeight: 'bold'
                    }}
                  />
                  <Tab
                    label="Price History"
                    icon={<Timeline />}
                    sx={{
                      py: 2,
                      px: 3,
                      fontWeight: 'bold'
                    }}
                  />
                  <Tab
                    label="Analytics"
                    icon={<Analytics />}
                    sx={{
                      py: 2,
                      px: 3,
                      fontWeight: 'bold'
                    }}
                  />
                </Tabs>
                <Box sx={{ p: 4, backgroundColor: 'white', width: '100%' }}>
                  {tabValue === 0 && (
                    <Box>
                      <Typography variant="h5" sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                        Price Movement Chart
                        {loadingHistory && (
                          <CircularProgress size={20} sx={{ ml: 2, color: 'primary.main' }} />
                        )}
                      </Typography>
                      {/* Range Selector Buttons (moved here) */}
                      <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
                        {rangeOptions.map(opt => (
                          <Button
                            type="button"
                            key={opt.value}
                            variant={timeRange === String(opt.value) ? 'contained' : 'outlined'}
                            size="small"
                            sx={{ minWidth: 48, fontWeight: 'bold', borderRadius: 2 }}
                            onClick={() => setTimeRange(String(opt.value))}
                          >
                            {opt.label}
                          </Button>
                        ))}

                      </Box>
                      <Card sx={{ mb: 4 }}>
                        <CardContent>
                          <div id="price-chart-container">
                            <ResponsiveContainer width="100%" height={340}>
                              {(() => {
                                const chartData = buildContinuousChartData();
                                let color = '#2E7D32'; // green by default
                                if (chartData.length > 1) {
                                  const prev = chartData[chartData.length - 2].price;
                                  const curr = chartData[chartData.length - 1].price;
                                  if (curr < prev) color = '#D32F2F'; // red
                                }
                                const prices = chartData
                                  .map((point) => Number(point.price))
                                  .filter((value) => Number.isFinite(value));
                                const minPrice = prices.length ? Math.min(...prices) : 0;
                                const maxPrice = prices.length ? Math.max(...prices) : 0;
                                const pad = Math.max(10, (maxPrice - minPrice) * 0.25);
                                const yMin = Math.floor(minPrice - pad);
                                const yMax = Math.ceil(maxPrice + pad);
                                return (
                                  <AreaChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                                    <defs>
                                      <linearGradient id="colorPriceDynamic" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={color} stopOpacity={0.55}/>
                                        <stop offset="85%" stopColor={color} stopOpacity={0.12}/>
                                        <stop offset="100%" stopColor={color} stopOpacity={0.02}/>
                                      </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="2 6" vertical={false} stroke="#f0f0f0" />
                                    <XAxis
                                      dataKey="date"
                                      tick={{ fontSize: 14, fill: '#888' }}
                                      axisLine={false}
                                      tickLine={false}
                                      minTickGap={timeRange === '1d' || timeRange === '1w' ? 8 : 28}
                                      interval="preserveStartEnd"
                                    />
                                    <YAxis
                                      domain={[yMin, yMax]}
                                      tick={{ fontSize: 14, fill: '#888' }}
                                      tickFormatter={(value) => `₹${value}`}
                                      axisLine={false}
                                      tickLine={false}
                                      width={60}
                                    />
                                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(46,125,50,0.07)' }} />
                                    <Area
                                      type="monotone"
                                      dataKey="price"
                                      stroke={color}
                                      strokeWidth={4}
                                      fill="url(#colorPriceDynamic)"
                                      fillOpacity={1}
                                      baseValue={yMin}
                                      dot={{ r: 5, stroke: color, strokeWidth: 2, fill: '#fff' }}
                                      activeDot={{ r: 7 }}
                                      isAnimationActive={true}
                                      animationDuration={1200}
                                    />
                                    <Brush dataKey="date" height={24} stroke={color} travellerWidth={12} fill="#e8f5e9" />
                                  </AreaChart>
                                );
                              })()}
                            </ResponsiveContainer>
                          </div>
                        </CardContent>
                      </Card>
                    </Box>
                  )}
                  {tabValue === 1 && (
                    <TableContainer>
                      <Table>
                        <TableHead>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 'bold' }}>Date</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Price (₹)</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Change</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>Trend</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {priceHistory.slice(-10).reverse().map((record, index, reversedArray) => {
                            const prevRecord = reversedArray[index + 1];
                            const change = prevRecord ? record.price - prevRecord.price : 0;
                            const trend = change > 0 ? 'up' : change < 0 ? 'down' : 'neutral';
                            return (
                              <TableRow key={record.id || `${record.changedAt}-${index}`} hover>
                                <TableCell>{formatPriceChangedAt(record.changedAt || record.date)}</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>₹{record.price}</TableCell>
                                <TableCell sx={{
                                  color: getTrendColor(trend),
                                  fontWeight: 'bold'
                                }}>
                                  {change > 0 ? '+' : ''}₹{Math.round(change * 100) / 100}
                                </TableCell>
                                <TableCell>
                                  {getTrendIcon(trend)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                  {tabValue === 2 && (
                    <Box>
                      <Typography variant="h5" gutterBottom sx={{ mb: 4 }}>
                        Analytics Insights
                      </Typography>
                      <Grid container spacing={3} sx={{ width: '100%' }}>
                        <Grid span={12} sm={6} md={4} lg={4} sx={{ width: '100%' }}>
                          <Card sx={{ height: '100%', bgcolor: '#e8f5e8', boxShadow: 3, borderRadius: 3, width: '100%', maxWidth: '90%', mx: 'auto'  }}>
                            <CardContent sx={{ textAlign: 'center', py: 3 }}>
                              <Typography variant="h4" color="#2e7d32" sx={{ fontWeight: 'bold', mb: 1 }}>
                                ₹{stats.maxPrice}
                              </Typography>
                              <Typography variant="h6" color="text.secondary" sx={{ mb: 1 }}>
                                Highest Price
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Peak value in selected period
                              </Typography>
                            </CardContent>
                          </Card>
                        </Grid>
                        <Grid span={12} sm={6} md={4} lg={4} sx={{ width: '100%' }}>
                          <Card sx={{ height: '100%', bgcolor: '#ffe8e8', boxShadow: 3, borderRadius: 3, width: '100%', maxWidth: '90%', mx: 'auto'  }}>
                            <CardContent sx={{ textAlign: 'center', py: 3 }}>
                              <Typography variant="h4" color="#d32f2f" sx={{ fontWeight: 'bold', mb: 1 }}>
                                ₹{stats.minPrice}
                              </Typography>
                              <Typography variant="h6" color="text.secondary" sx={{ mb: 1 }}>
                                Lowest Price
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Minimum value in selected period
                              </Typography>
                            </CardContent>
                          </Card>
                        </Grid>
                        <Grid span={12} sm={6} md={4} lg={4} sx={{ width: '100%' }}>
                          <Card sx={{ height: '100%', bgcolor: '#e3f2fd', boxShadow: 3, borderRadius: 3, width: '100%', maxWidth: '90%', mx: 'auto' }}>
                            <CardContent sx={{ textAlign: 'center', py: 3 }}>
                              <Typography variant="h4" color="#2e7d32" sx={{ fontWeight: 'bold', mb: 1 }}>
                                ₹{stats.avgPrice}
                              </Typography>
                              <Typography variant="h6" color="text.secondary" sx={{ mb: 1 }}>
                                Average Price
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Mean price over selected period
                              </Typography>
                            </CardContent>
                          </Card>
                        </Grid>
                        <Grid span={12} sm={6} md={6} lg={6} sx={{ width: '100%' }}>
                          <Card sx={{ height: '100%', bgcolor: '#e3f2fd', boxShadow: 3, borderRadius: 3, width: '100%', maxWidth: '90%', mx: 'auto' }}>
                            <CardContent sx={{ textAlign: 'center', py: 3 }}>
                              <Typography variant="h4" color="#2e7d32" sx={{ fontWeight: 'bold', mb: 1 }}>
                                {stats.avgPrice && stats.maxPrice && stats.minPrice ? Math.round(((stats.maxPrice - stats.minPrice) / stats.avgPrice) * 100) : 0}%
                              </Typography>
                              <Typography variant="h6" color="text.secondary" sx={{ mb: 1 }}>
                                Price Volatility
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Price fluctuation range percentage
                              </Typography>
                            </CardContent>
                          </Card>
                        </Grid>
                        <Grid span={12} sm={6} md={6} lg={6} sx={{ width: '100%' }}>
                          <Card sx={{ height: '100%', bgcolor: '#e8f5e8', boxShadow: 3, borderRadius: 3, width: '100%', maxWidth: '90%', mx: 'auto' }}>
                            <CardContent sx={{ textAlign: 'center', py: 3 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2, mb: 1 }}>
                                {getTrendIcon(priceChange.trend)}
                                <Typography variant="h4" sx={{
                                  color: getTrendColor(priceChange.trend),
                                  fontWeight: 'bold'
                                }}>
                                  {priceChange.trend === 'up' ? 'Bullish' : priceChange.trend === 'down' ? 'Bearish' : 'Neutral'}
                                </Typography>
                              </Box>
                              <Typography variant="h6" color="text.secondary" sx={{ mb: 1 }}>
                                Market Trend
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                Current market sentiment and direction
                              </Typography>
                            </CardContent>
                          </Card>
                        </Grid>
                        <Grid span={12} sx={{ width: '100%' }}>
                          <Card sx={{ boxShadow: 3, borderRadius: 3, width: '100%' }}>
                            <CardContent sx={{ p: 4 }}>
                              <Typography variant="h6" gutterBottom sx={{ mb: 3 }}>
                                Price Performance Summary
                              </Typography>
                              <Grid container spacing={3} sx={{ width: '100%' }}>
                                <Grid span={12} sm={6} md={4} lg={4} sx={{ width: '100%' }}>
                                  <Box sx={{ textAlign: 'center', p: 3, bgcolor: '#e8f5e8', boxShadow: 3, borderRadius: 3, width: '100%', maxWidth: '90%', mx: 'auto'  }}>
                                    <Typography variant="h6" color="#2e7d32" sx={{ fontWeight: 'bold', mb: 1 }}>
                                      Current Price
                                    </Typography>
                                    <Typography variant="h4" sx={{ fontWeight: 'bold', color: getTrendColor(priceChange.trend) }}>
                                      ₹{priceHistory[priceHistory.length - 1]?.price || selectedProduct.price}
                                    </Typography>
                                  </Box>
                                </Grid>
                                <Grid span={12} sm={6} md={4} lg={4} sx={{ width: '100%' }}>
                                  <Box sx={{ textAlign: 'center', p: 3, bgcolor: '#ffe8e8', boxShadow: 3, borderRadius: 3, width: '100%', maxWidth: '90%', mx: 'auto'  }}>
                                    <Typography variant="h6" color="#d32f2f" sx={{ fontWeight: 'bold', mb: 1 }}>
                                      Price Change
                                    </Typography>
                                    <Typography variant="h4" sx={{
                                      fontWeight: 'bold',
                                      color: getTrendColor(priceChange.trend)
                                    }}>
                                      {priceChange.trend === 'up' ? '+' : ''}₹{priceChange.change}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                      ({priceChange.trend === 'up' ? '+' : ''}{priceChange.percentage}%)
                                    </Typography>
                                  </Box>
                                </Grid>
                                <Grid span={12} sm={6} md={4} lg={4} sx={{ width: '100%' }}>
                                  <Box sx={{ textAlign: 'center', p: 3, bgcolor: '#e3f2fd', boxShadow: 3, borderRadius: 3, width: '100%', maxWidth: '90%', mx: 'auto'  }}>
                                    <Typography variant="h6" color="#2e7d32" sx={{ fontWeight: 'bold', mb: 1 }}>
                                      Price Range
                                    </Typography>
                                    <Typography variant="h5" sx={{ fontWeight: 'bold' }}>
                                      ₹{stats.minPrice} - ₹{stats.maxPrice}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                      Min to Max in period
                                    </Typography>
                                  </Box>
                                </Grid>
                              </Grid>
                            </CardContent>
                          </Card>
                        </Grid>
                      </Grid>
                    </Box>
                  )}
                </Box>
              </Paper>
            </>
          )}
          {!selectedProduct && (
            <Alert severity="info" sx={{ textAlign: 'center' }}>
              Select a product to view analytics.
            </Alert>
          )}
        </Box>
      </Box>
    </Fade>
  );
};

export default PriceAnalytics; 