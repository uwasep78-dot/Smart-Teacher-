import React, { useState, useEffect, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { staffIdAPI, teacherAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { BadgeCheck, GraduationCap, CreditCard, Printer } from 'lucide-react';
import { format } from 'date-fns';

export default function StaffId() {
  const { user } = useAuth();
  const isTeacher = user?.role === 'teacher';
  const [teachers, setTeachers] = useState([]);
  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = isTeacher
        ? await staffIdAPI.getMine()
        : await staffIdAPI.getForTeacher(selectedTeacher);
      setCard(response.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load staff ID');
    } finally {
      setLoading(false);
    }
  }, [isTeacher, selectedTeacher]);

  useEffect(() => {
    if (isTeacher) {
      loadCard();
      return;
    }
    teacherAPI.getAll({ status: 'APPROVED', limit: 200 })
      .then((res) => {
        const list = res.data?.data?.teachers || [];
        setTeachers(list);
        if (list.length) setSelectedTeacher(list[0]._id);
      })
      .catch(() => setError('Failed to load teachers'));
  }, [isTeacher, loadCard]);

  useEffect(() => {
    if (!isTeacher && selectedTeacher) loadCard();
  }, [isTeacher, selectedTeacher, loadCard]);

  const teacher = card?.teacher;

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">Digital Staff ID</h1>
          <p className="page-subtitle">Verifiable staff identity with a signed QR code</p>
        </div>
        {!isTeacher && teachers.length > 0 && (
          <select
            value={selectedTeacher}
            onChange={(e) => setSelectedTeacher(e.target.value)}
            className="input w-full sm:w-64"
            aria-label="Select teacher"
          >
            {teachers.map((t) => (
              <option key={t._id} value={t._id}>{t.fullName} ({t.teacherId})</option>
            ))}
          </select>
        )}
      </div>

      {error && <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700">{error}</div>}

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent"></div>
        </div>
      ) : teacher ? (
        <div className="flex flex-col items-center gap-5">
          <div id="staff-id-card" className="w-full max-w-sm rounded-2xl overflow-hidden shadow-lg border border-gray-200 bg-white">
            <div className="bg-gradient-to-r from-primary-800 to-primary-600 px-6 py-5 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-6 h-6" />
                  <span className="font-semibold tracking-wide">Smart Attendance</span>
                </div>
                <CreditCard className="w-6 h-6 opacity-80" />
              </div>
              <p className="text-xs text-primary-100 mt-2">STAFF IDENTIFICATION CARD</p>
            </div>
            <div className="p-6 flex items-center gap-5">
              <div className="w-24 h-24 rounded-2xl bg-primary-100 flex items-center justify-center flex-shrink-0">
                <span className="text-3xl font-bold text-primary-700">
                  {teacher.fullName?.split(' ').map(part => part[0]).slice(0, 2).join('')}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-lg font-bold text-gray-900 truncate">{teacher.fullName}</p>
                <p className="text-sm text-gray-500">{teacher.teacherId}</p>
                <p className="text-sm text-gray-600 mt-1 truncate">{teacher.department?.name || 'No department'}</p>
                <p className="text-sm text-gray-500">{teacher.subject}</p>
              </div>
            </div>
            <div className="px-6 pb-6 flex items-end justify-between gap-4">
              <div className="text-xs text-gray-500 space-y-1">
                <p className="flex items-center gap-1 text-green-700 font-medium">
                  <BadgeCheck className="w-4 h-4" />
                  {teacher.status === 'APPROVED' ? 'Verified staff member' : teacher.status}
                </p>
                <p>Issued: {card.issuedAt ? format(new Date(card.issuedAt), 'MMM d, yyyy') : '—'}</p>
                <p>Valid until: {card.expiresAt ? format(new Date(card.expiresAt), 'MMM d, yyyy') : '—'}</p>
                <p className="font-mono text-[10px] text-gray-400 pt-1">Scan QR to verify</p>
              </div>
              <div className="bg-white p-2 rounded-xl border border-gray-200">
                <QRCodeSVG value={card.qrToken} size={92} level="M" />
              </div>
            </div>
          </div>
          <button onClick={() => window.print()} className="btn-secondary">
            <Printer className="w-4 h-4 mr-2" />
            Print / Save ID card
          </button>
        </div>
      ) : null}
    </div>
  );
}
