import React, { useCallback, useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import ReportView from './components/ReportView';
import DashboardView from './components/DashboardView';
import MapView from './components/MapView';
import RewardsView from './components/RewardsView';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import { useAuth } from './context/AuthContext';
import { useRewards } from './context/RewardsContext';
import {
  createReport as apiCreateReport,
  deleteReportById as apiDeleteReport,
  fetchMemoryStatus,
  fetchReports as apiFetchReports,
  seedMemory as apiSeedMemory,
  submitCategoryCorrection as apiSubmitCorrection,
  updateReportStatus as apiUpdateReportStatus,
  upvoteReportById as apiUpvoteReport,
} from './api/client';
import {
  loadSavedReportsFromStorage,
  storeReportHashRecord,
  syncReportHashes,
} from './utils/duplicateDetection';

export default function App() {
  const { user } = useAuth();
  const {
    awardForSubmission,
    awardForResolution,
    supportExistingReport,
  } = useRewards();
  const [activePage, setActivePage] = useState('report');
  const [reports, setReports] = useState(() => loadSavedReportsFromStorage());
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [focusedReportId, setFocusedReportId] = useState(null);
  const [memoryOnline, setMemoryOnline] = useState(null);

  const refreshMemoryStatus = useCallback(async () => {
    const status = await fetchMemoryStatus();
    setMemoryOnline(Boolean(status?.online));
  }, []);

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setApiError('');
    try {
      const data = await apiFetchReports();
      const loaded = Array.isArray(data.reports) ? data.reports : [];
      const { enrichedReports } = syncReportHashes(loaded);
      setReports(enrichedReports);
    } catch (err) {
      setApiError(
        err?.message || 'Unable to connect to the FixMyHyderabad backend.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
    refreshMemoryStatus();
  }, [loadReports, refreshMemoryStatus]);

  const handleNavigate = (page, reportId = null) => {
    setActivePage(page);
    setFocusedReportId(reportId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitReport = async (payload) => {
    const data = await apiCreateReport(payload);
    if (data?.report) {
      if (data.memory) {
        setMemoryOnline(Boolean(data.memory.online));
      }
      const savedReport = storeReportHashRecord({
        report: data.report,
        imageHash: payload.imageHash,
        dHash: payload.dHash,
        imageUrl: payload.imageUrl,
        thumbUrl: payload.thumbUrl,
      });
      const rewardOutcome = awardForSubmission(savedReport, reports);
      setReports((prev) => [savedReport, ...prev]);
      return {
        report: savedReport,
        rewardOutcome,
      };
    }
    throw new Error('Server did not return a created report.');
  };

  const handleCorrectCategory = async ({ reportId, oldCategory, newCategory }) => {
    const res = await apiSubmitCorrection({ reportId, oldCategory, newCategory });
    if (res?.memory) {
      setMemoryOnline(Boolean(res.memory.online));
    }
    if (res?.report) {
      setReports((prev) =>
        prev.map((item) =>
          item.id === reportId
            ? {
                ...item,
                category: res.report.category,
                department: res.report.department,
              }
            : item
        )
      );
      storeReportHashRecord({
        report: {
          ...res.report,
          imageUrl: res.report.imageUrl,
          thumbUrl: res.report.thumbUrl,
        },
      });
    }
    return res;
  };

  const handleSeedMemory = async () => {
    const res = await apiSeedMemory();
    setMemoryOnline(Boolean(res?.online));
    return res;
  };

  const handleSupportReport = async (targetReport) => {
    const rewardResult = supportExistingReport(targetReport, user);
    if (rewardResult.alreadySupported) {
      return rewardResult;
    }

    try {
      const res = await apiUpvoteReport(targetReport.id);
      if (res?.report) {
        setReports((prev) =>
          prev.map((item) => (item.id === targetReport.id ? res.report : item))
        );
      }
    } catch {
      setReports((prev) =>
        prev.map((item) =>
          item.id === targetReport.id
            ? { ...item, upvotes: (item.upvotes || 0) + 1 }
            : item
        )
      );
    }

    return rewardResult;
  };

  const handleUpdateStatus = async (id, status) => {
    const data = await apiUpdateReportStatus(id, status);
    if (data?.report) {
      if (data.memory) {
        setMemoryOnline(Boolean(data.memory.online));
      }
      setReports((prev) =>
        prev.map((item) => (item.id === id ? data.report : item))
      );
      if (status === 'Resolved') {
        awardForResolution(data.report, user);
      }
    }
  };

  const handleDeleteReport = async (id) => {
    await apiDeleteReport(id);
    setReports((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF7] text-[#0F172A]">
      <Navbar
        activePage={activePage}
        onNavigate={(page) => handleNavigate(page, null)}
        reportCount={reports.length}
        memoryOnline={memoryOnline}
      />

      {apiError && (
        <div className="border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-center text-xs font-medium text-[#DC2626]">
          <span>{apiError}</span>
          <button
            type="button"
            onClick={loadReports}
            className="ml-3 underline underline-offset-2 hover:text-[#991B1B]"
          >
            Retry
          </button>
        </div>
      )}

      <main className="flex-1">
        {activePage === 'report' && (
          <ReportView
            reports={reports}
            memoryOnline={memoryOnline}
            onSubmitReport={handleSubmitReport}
            onSupportReport={handleSupportReport}
            onCorrectCategory={handleCorrectCategory}
            onMemoryStatusChange={setMemoryOnline}
            onNavigate={handleNavigate}
          />
        )}

        {activePage === 'dashboard' && (
          <DashboardView
            reports={reports}
            isLoading={isLoading}
            onUpdateStatus={handleUpdateStatus}
            onDeleteReport={handleDeleteReport}
            onOpenOnMap={(reportId) => handleNavigate('map', reportId)}
            onOpenReport={() => handleNavigate('report')}
            onOpenRewards={() => handleNavigate('rewards')}
          />
        )}

        {activePage === 'map' && (
          <MapView
            reports={reports}
            focusedReportId={focusedReportId}
            onClearFocus={() => setFocusedReportId(null)}
          />
        )}

        {activePage === 'rewards' && <RewardsView />}
      </main>

      <Footer memoryOnline={memoryOnline} onSeedMemory={handleSeedMemory} />
      <AuthModal />
    </div>
  );
}
