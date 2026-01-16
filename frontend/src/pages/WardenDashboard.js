import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge } from '../components/StatusBadge';
import { LogOut, CheckCircle, XCircle, Clock, Phone } from 'lucide-react';
import { toast } from 'sonner';

export const WardenDashboard = () => {
  const { user, logout, token, API } = useAuth();
  const [pendingRequests, setPendingRequests] = useState([]);
  const [allGatepasses, setAllGatepasses] = useState([]);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPendingRequests();
    fetchAllGatepasses();
  }, []);

  const fetchPendingRequests = async () => {
    try {
      const response = await axios.get(`${API}/warden/pending-requests`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPendingRequests(response.data);
    } catch (error) {
      console.error('Failed to fetch pending requests', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllGatepasses = async () => {
    try {
      const response = await axios.get(`${API}/warden/all-gatepasses`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAllGatepasses(response.data);
    } catch (error) {
      console.error('Failed to fetch gatepasses', error);
    }
  };

  const handleApproval = async (gatepassId, action) => {
    try {
      await axios.post(
        `${API}/warden/approve-gatepass`,
        { gatepass_id: gatepassId, action, remarks },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`Gatepass ${action === 'approve' ? 'approved' : 'rejected'}`);
      setSelectedRequest(null);
      setRemarks('');
      fetchPendingRequests();
      fetchAllGatepasses();
    } catch (error) {
      toast.error('Action failed');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div>
              <h1 className="text-2xl font-bold font-heading" data-testid="warden-dashboard-title">
                Warden Portal
              </h1>
              <p className="text-sm text-muted-foreground">Welcome, {user?.name}</p>
            </div>
            <Button variant="outline" onClick={logout} data-testid="logout-btn">
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs defaultValue="pending" className="space-y-6">
          <TabsList>
            <TabsTrigger value="pending" data-testid="pending-tab">
              <Clock className="mr-2 h-4 w-4" />
              Pending ({pendingRequests.length})
            </TabsTrigger>
            <TabsTrigger value="history" data-testid="history-tab">
              History
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="space-y-6">
            {loading ? (
              <div className="text-center py-12">Loading...</div>
            ) : pendingRequests.length === 0 ? (
              <Card className="p-12 text-center" data-testid="no-pending">
                <p className="text-muted-foreground">No pending requests</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-6" data-testid="pending-list">
                {pendingRequests.map((request) => (
                  <Card key={request.id} className="hover:shadow-md transition-shadow" data-testid={`request-${request.id}`}>
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle>{request.student_name}</CardTitle>
                          <CardDescription>Hall Ticket: {request.hall_ticket}</CardDescription>
                        </div>
                        <StatusBadge status={request.status} />
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Outing</p>
                          <p className="font-medium">{request.outing_date} at {request.outing_time}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Return</p>
                          <p className="font-medium">{request.return_date} at {request.return_time}</p>
                        </div>
                      </div>
                      <div>
                        <p className="text-muted-foreground text-sm">Reason</p>
                        <p className="mt-1">{request.reason}</p>
                      </div>
                      <div className="border-t pt-4">
                        <p className="font-semibold mb-2">Parent Contact Details</p>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <p className="text-muted-foreground">Parent Name</p>
                            <p className="font-medium">{request.parent_name}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Parent Mobile</p>
                            <p className="font-medium flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {request.parent_mobile}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => setSelectedRequest(request)}
                          className="flex-1"
                          data-testid={`review-btn-${request.id}`}
                        >
                          Review Request
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="history" className="space-y-6">
            <div className="grid grid-cols-1 gap-6" data-testid="history-list">
              {allGatepasses.map((gatepass) => (
                <Card key={gatepass.id} data-testid={`history-${gatepass.id}`}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle>{gatepass.student_name}</CardTitle>
                        <CardDescription>Hall Ticket: {gatepass.hall_ticket}</CardDescription>
                      </div>
                      <StatusBadge status={gatepass.status} />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Outing</p>
                        <p className="font-medium">{gatepass.outing_date} at {gatepass.outing_time}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Return</p>
                        <p className="font-medium">{gatepass.return_date} at {gatepass.return_time}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {selectedRequest && (
        <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Review Gatepass Request</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <p className="font-semibold text-lg">{selectedRequest.student_name}</p>
                <p className="text-sm text-muted-foreground">Hall Ticket: {selectedRequest.hall_ticket}</p>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Outing</p>
                  <p className="font-medium">{selectedRequest.outing_date} at {selectedRequest.outing_time}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Return</p>
                  <p className="font-medium">{selectedRequest.return_date} at {selectedRequest.return_time}</p>
                </div>
              </div>
              <div>
                <p className="text-muted-foreground text-sm">Reason</p>
                <p className="mt-1">{selectedRequest.reason}</p>
              </div>
              <div className="border-t pt-4">
                <p className="font-semibold mb-2">Parent Details (for verification)</p>
                <div className="space-y-2 text-sm">
                  <p><strong>Name:</strong> {selectedRequest.parent_name}</p>
                  <p><strong>Mobile:</strong> {selectedRequest.parent_mobile}</p>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Remarks (optional)</label>
                <Textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Add any remarks..."
                  rows={3}
                  data-testid="remarks-input"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => handleApproval(selectedRequest.id, 'approve')}
                  className="flex-1"
                  data-testid="approve-btn"
                >
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Approve
                </Button>
                <Button
                  onClick={() => handleApproval(selectedRequest.id, 'reject')}
                  variant="destructive"
                  className="flex-1"
                  data-testid="reject-btn"
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Reject
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
