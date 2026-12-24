import { computeQuotationTotals, getOffsetDateISO, getTodayISO } from './format';
import { Institution, LocationZone, Quotation, StaffMember, VisitRecord } from './types';

export type AnalyticsPeriod = 'all' | 'month' | '7d' | 'today';
export type StaffStatusFilter = 'all' | 'active' | 'inactive';

export interface StaffAnalyticsRow {
  member: StaffMember;
  zoneNames: string;
  zoneCount: number;
  totalAssigned: number;
  visitsCompleted: number;
  liveVisitsCount: number;
  gpsVerifiedCount: number;
  outsideMeetingsCount: number;
  gpsCompliancePct: number;
  followupsTomorrow: number;
  totalQuotesVal: number;
  confirmedOrdersVal: number;
  totalQuotesCount: number;
  draftQuotesCount: number;
  sentQuotesCount: number;
  ordersClosed: number;
  winRatePct: number;
  openTotal: number;
  closedTotal: number;
  closedPct: number;
  avgQuoteVal: number;
  memberVisits: VisitRecord[];
  memberQuotes: Quotation[];
}

export interface ZoneAnalyticsRow {
  locationId: string;
  zoneName: string;
  city: string;
  zoneCode: string;
  openSchools: number;
  closedSchools: number;
  totalSchools: number;
  closurePct: number;
  visitsCount: number;
  quotesCount: number;
  quotesValue: number;
  ordersCount: number;
}

export interface FocusProductRow {
  product: string;
  count: number;
  sharePct: number;
}

export interface QuoteStatusSlice {
  name: 'Draft' | 'Sent' | 'Order Confirmed';
  count: number;
  value: number;
  color: string;
}

export interface StaffAnalyticsSummary {
  rows: StaffAnalyticsRow[];
  totalAssigned: number;
  totalVisits: number;
  avgVisitsPerRep: number;
  totalQuotesCount: number;
  totalQuotesValue: number;
  avgQuoteValue: number;
  totalOrders: number;
  confirmedOrderValue: number;
  winRatePct: number;
  totalOpen: number;
  totalClosed: number;
  overallClosurePct: number;
  totalTomorrowFollowUps: number;
  totalGpsVerified: number;
  totalOutsideMeetings: number;
  gpsCompliancePct: number;
  topPerformer: StaffAnalyticsRow | null;
  zoneRows: ZoneAnalyticsRow[];
  focusProducts: FocusProductRow[];
  quoteStatusSlices: QuoteStatusSlice[];
  visitTrend: Array<{ date: string; label: string; visits: number; quotesNeeded: number; orders: number }>;
}

function isDateInPeriod(dateISO: string, period: AnalyticsPeriod, todayISO: string): boolean {
  if (period === 'all') return true;
  if (!dateISO) return false;
  if (period === 'today') return dateISO === todayISO;
  if (period === '7d') return dateISO >= getOffsetDateISO(-6) && dateISO <= todayISO;
  return dateISO.slice(0, 7) === todayISO.slice(0, 7);
}

function formatShortDay(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mIdx = Number(parts[1]) - 1;
  return `${Number(parts[2])} ${months[mIdx] ?? ''}`;
}

export function computeStaffAnalytics(params: {
  staff: StaffMember[];
  locations: LocationZone[];
  institutions: Institution[];
  visits: VisitRecord[];
  quotations: Quotation[];
  period: AnalyticsPeriod;
  zoneId: string;
  statusFilter: StaffStatusFilter;
  search: string;
}): StaffAnalyticsSummary {
  const { staff, locations, institutions, visits, quotations, period, zoneId, statusFilter, search } = params;
  const todayISO = getTodayISO();
  const tomorrowISO = getOffsetDateISO(1);
  const useBaseline = period === 'all' || period === 'month';

  const locMap = new Map(locations.map((l) => [l.id, l]));
  const instMap = new Map(institutions.map((i) => [i.id, i]));
  const query = search.trim().toLowerCase();

  const filteredVisitsByPeriod = visits.filter((v) => {
    if (!isDateInPeriod(v.date, period, todayISO)) return false;
    if (zoneId !== 'all' && v.locationId !== zoneId) return false;
    return true;
  });

  const filteredQuotesByPeriod = quotations.filter((qt) => {
    if (qt.deletedAt) return false;
    if (!isDateInPeriod(qt.date, period, todayISO)) return false;
    if (zoneId !== 'all') {
      const inst = qt.institutionId ? instMap.get(qt.institutionId) : undefined;
      if (inst && inst.locationId !== zoneId) return false;
    }
    return true;
  });

  const rows: StaffAnalyticsRow[] = staff
    .filter((member) => {
      if (statusFilter === 'active' && !member.active) return false;
      if (statusFilter === 'inactive' && member.active) return false;
      if (zoneId !== 'all' && !member.locationIds.includes(zoneId)) return false;
      return true;
    })
    .map((member) => {
      const scopedZoneIds =
        zoneId === 'all' ? member.locationIds : member.locationIds.filter((id) => id === zoneId);

      const assignedInsts = institutions.filter((inst) => scopedZoneIds.includes(inst.locationId));
      const memberVisits = filteredVisitsByPeriod.filter((v) => v.staffId === member.id);
      const memberQuotes = filteredQuotesByPeriod.filter((qt) => qt.preparedByStaffId === member.id);

      const liveQuotesValue = memberQuotes.reduce(
        (sum, qt) => sum + computeQuotationTotals(qt.items, qt.otherCharges).grandTotal,
        0
      );
      const confirmedQuotes = memberQuotes.filter(
        (qt) => qt.status === 'Order Confirmed' || Boolean(qt.orderNo)
      );
      const liveConfirmedVal = confirmedQuotes.reduce(
        (sum, qt) => sum + computeQuotationTotals(qt.items, qt.otherCharges).grandTotal,
        0
      );
      const draftQuotesCount = memberQuotes.filter((qt) => qt.status === 'Draft').length;
      const sentQuotesCount = memberQuotes.filter((qt) => qt.status === 'Sent').length;

      const gpsVerifiedCount = memberVisits.filter((v) => v.gpsVerified).length;
      const outsideMeetingsCount = memberVisits.filter((v) => v.isOutsideMeeting).length;
      const gpsCompliancePct =
        memberVisits.length > 0 ? Math.round((gpsVerifiedCount / memberVisits.length) * 100) : 100;

      const latestByInst = new Map<string, VisitRecord>();
      for (const v of visits) {
        if (v.staffId !== member.id) continue;
        if (zoneId !== 'all' && v.locationId !== zoneId) continue;
        const prev = latestByInst.get(v.institutionId);
        if (!prev || v.date > prev.date || (v.date === prev.date && v.id > prev.id)) {
          latestByInst.set(v.institutionId, v);
        }
      }
      const followupsTomorrow = Array.from(latestByInst.values()).filter((v) => {
        const inst = instMap.get(v.institutionId);
        return v.nextVisitDate === tomorrowISO && inst?.status === 'Open';
      }).length;

      const liveOpen = assignedInsts.filter((i) => i.status === 'Open').length;
      const liveClosed = assignedInsts.filter((i) => i.status === 'Closed').length;

      const zoneNames = member.locationIds
        .map((id) => locMap.get(id)?.name)
        .filter(Boolean)
        .join(', ');

      const baselineMultiplier = useBaseline && zoneId === 'all' ? 1 : 0;
      const totalAssigned = (member.baselineAssigned ?? 0) * baselineMultiplier + assignedInsts.length;
      const visitsCompleted = (member.baselineVisits ?? 0) * baselineMultiplier + memberVisits.length;
      const totalQuotesVal = (member.baselineQuotesValue ?? 0) * baselineMultiplier + liveQuotesValue;
      const totalQuotesCount =
        (member.baselineQuotesCount ?? 0) * baselineMultiplier + memberQuotes.length;
      const ordersClosed =
        (member.baselineOrders ?? 0) * baselineMultiplier + confirmedQuotes.length;
      const closedTotal = (member.baselineClosed ?? 0) * baselineMultiplier + liveClosed;
      const openTotal = Math.max(liveOpen, totalAssigned - closedTotal);
      const closedPct =
        totalAssigned > 0 ? Math.min(100, Math.round((closedTotal / totalAssigned) * 100)) : 0;
      const winRatePct =
        totalQuotesCount > 0 ? Math.min(100, Math.round((ordersClosed / totalQuotesCount) * 100)) : 0;
      const avgQuoteVal = totalQuotesCount > 0 ? totalQuotesVal / totalQuotesCount : 0;

      const estimatedBaselineOrderVal =
        baselineMultiplier && (member.baselineQuotesCount ?? 0) > 0
          ? ((member.baselineQuotesValue ?? 0) / (member.baselineQuotesCount ?? 1)) *
            (member.baselineOrders ?? 0)
          : 0;
      const confirmedOrdersVal = liveConfirmedVal + estimatedBaselineOrderVal;

      return {
        member,
        zoneNames: zoneNames || 'Unassigned',
        zoneCount: member.locationIds.length,
        totalAssigned,
        visitsCompleted,
        liveVisitsCount: memberVisits.length,
        gpsVerifiedCount,
        outsideMeetingsCount,
        gpsCompliancePct,
        followupsTomorrow,
        totalQuotesVal,
        confirmedOrdersVal,
        totalQuotesCount,
        draftQuotesCount,
        sentQuotesCount,
        ordersClosed,
        winRatePct,
        openTotal,
        closedTotal,
        closedPct,
        avgQuoteVal,
        memberVisits,
        memberQuotes,
      };
    })
    .filter((r) => {
      if (!query) return true;
      return `${r.member.name} ${r.member.role} ${r.zoneNames}`.toLowerCase().includes(query);
    });

  const totalAssigned = rows.reduce((s, r) => s + r.totalAssigned, 0);
  const totalVisits = rows.reduce((s, r) => s + r.visitsCompleted, 0);
  const activeInView = rows.filter((r) => r.member.active).length || 1;
  const avgVisitsPerRep = Math.round((totalVisits / activeInView) * 10) / 10;
  const totalQuotesCount = rows.reduce((s, r) => s + r.totalQuotesCount, 0);
  const totalQuotesValue = rows.reduce((s, r) => s + r.totalQuotesVal, 0);
  const avgQuoteValue = totalQuotesCount > 0 ? totalQuotesValue / totalQuotesCount : 0;
  const totalOrders = rows.reduce((s, r) => s + r.ordersClosed, 0);
  const confirmedOrderValue = rows.reduce((s, r) => s + r.confirmedOrdersVal, 0);
  const winRatePct =
    totalQuotesCount > 0 ? Math.min(100, Math.round((totalOrders / totalQuotesCount) * 100)) : 0;
  const totalOpen = rows.reduce((s, r) => s + r.openTotal, 0);
  const totalClosed = rows.reduce((s, r) => s + r.closedTotal, 0);
  const overallClosurePct =
    totalAssigned > 0 ? Math.min(100, Math.round((totalClosed / totalAssigned) * 100)) : 0;
  const totalTomorrowFollowUps = rows.reduce((s, r) => s + r.followupsTomorrow, 0);
  const totalGpsVerified = rows.reduce((s, r) => s + r.gpsVerifiedCount, 0);
  const totalLiveVisits = rows.reduce((s, r) => s + r.liveVisitsCount, 0);
  const totalOutsideMeetings = rows.reduce((s, r) => s + r.outsideMeetingsCount, 0);
  const gpsCompliancePct =
    totalLiveVisits > 0 ? Math.round((totalGpsVerified / totalLiveVisits) * 100) : 100;

  const topPerformer =
    rows.length > 0
      ? [...rows].sort((a, b) => b.totalQuotesVal - a.totalQuotesVal || b.ordersClosed - a.ordersClosed)[0]
      : null;

  const zoneRows: ZoneAnalyticsRow[] = locations
    .filter((loc) => zoneId === 'all' || loc.id === zoneId)
    .map((loc) => {
      const zInsts = institutions.filter((i) => i.locationId === loc.id);
      const openSchools = zInsts.filter((i) => i.status === 'Open').length;
      const closedSchools = zInsts.filter((i) => i.status === 'Closed').length;
      const totalSchools = zInsts.length;
      const closurePct = totalSchools > 0 ? Math.round((closedSchools / totalSchools) * 100) : 0;
      const zVisits = filteredVisitsByPeriod.filter((v) => v.locationId === loc.id);
      const zQuotes = filteredQuotesByPeriod.filter((q) => {
        if (!q.institutionId) return false;
        const inst = instMap.get(q.institutionId);
        return inst?.locationId === loc.id;
      });
      const quotesValue = zQuotes.reduce(
        (sum, qt) => sum + computeQuotationTotals(qt.items, qt.otherCharges).grandTotal,
        0
      );
      const ordersCount = zQuotes.filter(
        (q) => q.status === 'Order Confirmed' || Boolean(q.orderNo)
      ).length;

      return {
        locationId: loc.id,
        zoneName: loc.name,
        city: loc.city,
        zoneCode: loc.zoneCode,
        openSchools,
        closedSchools,
        totalSchools,
        closurePct,
        visitsCount: zVisits.length,
        quotesCount: zQuotes.length,
        quotesValue,
        ordersCount,
      };
    })
    .sort((a, b) => b.quotesValue - a.quotesValue || b.visitsCount - a.visitsCount);

  const visibleStaffIds = new Set(rows.map((r) => r.member.id));
  const productCounts = new Map<string, number>();
  let totalProductMentions = 0;
  for (const v of filteredVisitsByPeriod) {
    if (!visibleStaffIds.has(v.staffId)) continue;
    for (const prod of v.focusProducts) {
      const key = prod.trim();
      if (!key) continue;
      productCounts.set(key, (productCounts.get(key) ?? 0) + 1);
      totalProductMentions += 1;
    }
  }
  const focusProducts: FocusProductRow[] = Array.from(productCounts.entries())
    .map(([product, count]) => ({
      product,
      count,
      sharePct: totalProductMentions > 0 ? Math.round((count / totalProductMentions) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const visibleQuotes = filteredQuotesByPeriod.filter(
    (q) => !q.preparedByStaffId || visibleStaffIds.has(q.preparedByStaffId)
  );
  const draftQuotes = visibleQuotes.filter((q) => q.status === 'Draft');
  const sentQuotes = visibleQuotes.filter((q) => q.status === 'Sent');
  const confirmedQuotesAll = visibleQuotes.filter(
    (q) => q.status === 'Order Confirmed' || Boolean(q.orderNo)
  );
  const sumQuotes = (list: Quotation[]) =>
    list.reduce((s, qt) => s + computeQuotationTotals(qt.items, qt.otherCharges).grandTotal, 0);

  const quoteStatusSlices: QuoteStatusSlice[] = [
    { name: 'Order Confirmed', count: confirmedQuotesAll.length, value: sumQuotes(confirmedQuotesAll), color: '#059669' },
    { name: 'Sent', count: sentQuotes.length, value: sumQuotes(sentQuotes), color: '#1E3A8A' },
    { name: 'Draft', count: draftQuotes.length, value: sumQuotes(draftQuotes), color: '#95491C' },
  ];

  const visitTrend = Array.from({ length: 7 }, (_, i) => {
    const iso = getOffsetDateISO(i - 6);
    const dayVisits = visits.filter(
      (v) =>
        v.date === iso &&
        visibleStaffIds.has(v.staffId) &&
        (zoneId === 'all' || v.locationId === zoneId)
    );
    return {
      date: iso,
      label: formatShortDay(iso),
      visits: dayVisits.length,
      quotesNeeded: dayVisits.filter((v) => v.orderStatus === 'quotation_needed').length,
      orders: dayVisits.filter((v) => v.orderStatus === 'order_confirmed').length,
    };
  });

  return {
    rows,
    totalAssigned,
    totalVisits,
    avgVisitsPerRep,
    totalQuotesCount,
    totalQuotesValue,
    avgQuoteValue,
    totalOrders,
    confirmedOrderValue,
    winRatePct,
    totalOpen,
    totalClosed,
    overallClosurePct,
    totalTomorrowFollowUps,
    totalGpsVerified,
    totalOutsideMeetings,
    gpsCompliancePct,
    topPerformer,
    zoneRows,
    focusProducts,
    quoteStatusSlices,
    visitTrend,
  };
}
