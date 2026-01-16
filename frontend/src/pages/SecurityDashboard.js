import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '../components/StatusBadge';
import { LogOut, ArrowRightCircle, ArrowLeftCircle, Users, UserX } from 'lucide-react';
import { toast } from 'sonner';

export const SecurityDashboard = () => {
  const { user, logout, token, API } = useAuth();
  const [approvedGatepasses, setApprovedGatepasses] = useState([]);
  const [stats, setStats] = useState({ students_out: 0, students_in: 0, not_returned: 0 });
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchApprovedGatepasses();
    fetchStats();
  }, []);

  const fetchApprovedGatepasses = async () => {
    try {
      const response = await axios.get(`${API}/security/approved-gatepasses`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setApprovedGatepasses(response.data);
    } catch (error) {
      console.error('Failed to fetch gatepasses', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API}/security/dashboard-stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      console.error('Failed to fetch stats', error);
    }
  };

  const handleMarkExit = async (gatepassId) => {
    try {
      const formData = new FormData();
      formData.append('gatepass_id', gatepassId);
      await axios.post(`${API}/security/mark-exit`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Exit marked successfully');
      fetchApprovedGatepasses();
      fetchStats();
    } catch (error) {
      toast.error('Failed to mark exit');
    }
  };

  const handleMarkReturn = async (gatepassId) => {
    try {
      const formData = new FormData();
      formData.append('gatepass_id', gatepassId);
      await axios.post(`${API}/security/mark-return`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Return marked successfully');
      fetchApprovedGatepasses();
      fetchStats();
    } catch (error) {
      toast.error('Failed to mark return');
    }
  };

  const filteredGatepasses = approvedGatepasses.filter(gp => 
    gp.student_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    gp.hall_ticket.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div>
              <h1 className="text-2xl font-bold font-heading" data-testid="security-dashboard-title">
                Security Portal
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
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8" data-testid="stats-section">
          <Card className="border-2">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Students Inside</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold" data-testid="students-in-count">{stats.students_in}</div>
            </CardContent>
          </Card>
          <Card className="border-2 border-orange-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Students Outside</CardTitle>
              <ArrowRightCircle className="h-4 w-4 text-orange-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-orange-600" data-testid="students-out-count">{stats.students_out}</div>
            </CardContent>
          </Card>
          <Card className="border-2 border-rose-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Not Returned</CardTitle>
              <UserX className="h-4 w-4 text-rose-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-rose-600" data-testid="not-returned-count">{stats.not_returned}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="approved" className="space-y-6">
          <TabsList>
            <TabsTrigger value="approved" data-testid="approved-tab">Approved Gatepasses</TabsTrigger>
            <TabsTrigger value="out" data-testid="out-tab">Students Out</TabsTrigger>
          </TabsList>

          <TabsContent value="approved" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">Approved Gatepasses</h2>
              <Input
                placeholder="Search by name or hall ticket..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="max-w-sm"
                data-testid="search-input"
              />
            </div>

            {loading ? (
              <div className="text-center py-12">Loading...</div>
            ) : filteredGatepasses.filter(gp => gp.status === 'approved').length === 0 ? (
              <Card className="p-12 text-center" data-testid="no-approved">
                <p className="text-muted-foreground">No approved gatepasses</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-6" data-testid="approved-list">
                {filteredGatepasses.filter(gp => gp.status === 'approved').map((gatepass) => (
                  <Card key={gatepass.id} className="hover:shadow-md transition-shadow" data-testid={`gatepass-${gatepass.id}`}>
                    <CardContent className="pt-6">
                      <div className="flex items-start gap-4">
                        <div className="flex-1">
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <p className="font-semibold text-lg">{gatepass.student_name}</p>
                              <p className="text-sm text-muted-foreground">Hall Ticket: {gatepass.hall_ticket}</p>
                            </div>
                            <StatusBadge status={gatepass.status} />
                          </div>
                          <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                            <div>
                              <p className="text-muted-foreground">Outing</p>
                              <p className="font-medium">{gatepass.outing_date} at {gatepass.outing_time}</p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">Return</p>
                              <p className="font-medium">{gatepass.return_date} at {gatepass.return_time}</p>
                            </div>
                          </div>
                          <Button
                            onClick={() => handleMarkExit(gatepass.id)}
                            className="w-full"
                            data-testid={`mark-exit-${gatepass.id}`}
                          >
                            <ArrowRightCircle className="mr-2 h-4 w-4" />
                            Mark EXIT
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="out" className="space-y-6">
            {filteredGatepasses.filter(gp => gp.status === 'out').length === 0 ? (
              <Card className="p-12 text-center" data-testid="no-out">
                <p className="text-muted-foreground">No students currently outside</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-6" data-testid="out-list">
                {filteredGatepasses.filter(gp => gp.status === 'out').map((gatepass) => (
                  <Card key={gatepass.id} className="hover:shadow-md transition-shadow border-orange-200" data-testid={`out-gatepass-${gatepass.id}`}>
                    <CardContent className="pt-6">
                      <div className="flex items-start gap-4">
                        <div className="flex-1">
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <p className="font-semibold text-lg">{gatepass.student_name}</p>
                              <p className="text-sm text-muted-foreground">Hall Ticket: {gatepass.hall_ticket}</p>
                              <p className="text-sm text-muted-foreground">Exit: {new Date(gatepass.exit_time).toLocaleString()}</p>
                            </div>
                            <StatusBadge status={gatepass.status} />
                          </div>
                          <Button
                            onClick={() => handleMarkReturn(gatepass.id)}
                            className="w-full"
                            data-testid={`mark-return-${gatepass.id}`}
                          >
                            <ArrowLeftCircle className="mr-2 h-4 w-4" />
                            Mark RETURN
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};
