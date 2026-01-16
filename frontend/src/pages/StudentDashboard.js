import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { StatusBadge } from '../components/StatusBadge';
import { PhotoCapture } from '../components/PhotoCapture';
import { LogOut, User, Plus, History, Bell } from 'lucide-react';
import { toast } from 'sonner';

export const StudentDashboard = () => {
  const { user, logout, token, API } = useAuth();
  const [gatepasses, setGatepasses] = useState([]);
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [formData, setFormData] = useState({
    outing_date: '',
    outing_time: '',
    return_date: '',
    return_time: '',
    reason: ''
  });

  useEffect(() => {
    fetchGatepasses();
    fetchBanners();
  }, []);

  const fetchGatepasses = async () => {
    try {
      const response = await axios.get(`${API}/students/gatepasses`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setGatepasses(response.data);
    } catch (error) {
      console.error('Failed to fetch gatepasses', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBanners = async () => {
    try {
      const response = await axios.get(`${API}/banners/active`);
      setBanners(response.data);
    } catch (error) {
      console.error('Failed to fetch banners', error);
    }
  };

  const handleCreateGatepass = async (e) => {
    e.preventDefault();
    
    if (!capturedPhoto) {
      toast.error('Please capture a photo');
      return;
    }

    try {
      await axios.post(
        `${API}/students/gatepass`,
        {
          ...formData,
          photo_data: capturedPhoto
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      toast.success('Gatepass request submitted!');
      setShowCreateDialog(false);
      setCapturedPhoto(null);
      setFormData({
        outing_date: '',
        outing_time: '',
        return_date: '',
        return_time: '',
        reason: ''
      });
      fetchGatepasses();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create gatepass');
    }
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div>
              <h1 className="text-2xl font-bold font-heading" data-testid="dashboard-title">
                Student Portal
              </h1>
              <p className="text-sm text-muted-foreground">Welcome, {user?.name}</p>
            </div>
            <Button
              variant="outline"
              onClick={logout}
              data-testid="logout-btn"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Banners */}
        {banners.length > 0 && (
          <div className="mb-8 space-y-4" data-testid="banners-section">
            {banners.map((banner) => (
              <Card key={banner.id} className="overflow-hidden border-2">
                <div className="flex items-center gap-4 p-4">
                  <Bell className="h-6 w-6 text-primary flex-shrink-0" />
                  <div className="flex-1">
                    <h3 className="font-semibold">{banner.title}</h3>
                    <p className="text-sm text-muted-foreground">{banner.description}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        <Tabs defaultValue="gatepasses" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 lg:w-auto">
            <TabsTrigger value="gatepasses" data-testid="gatepasses-tab">
              <History className="mr-2 h-4 w-4" />
              My Gatepasses
            </TabsTrigger>
            <TabsTrigger value="profile" data-testid="profile-tab">
              <User className="mr-2 h-4 w-4" />
              Profile
            </TabsTrigger>
          </TabsList>

          <TabsContent value="gatepasses" className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold font-heading">Gatepass Requests</h2>
                <p className="text-muted-foreground">View and create gatepass requests</p>
              </div>
              <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
                <DialogTrigger asChild>
                  <Button data-testid="create-gatepass-btn">
                    <Plus className="mr-2 h-4 w-4" />
                    Create Gatepass
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Create Gatepass Request</DialogTitle>
                    <DialogDescription>Fill in the details and capture a live photo</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleCreateGatepass} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="outing_date">Outing Date *</Label>
                        <Input
                          id="outing_date"
                          type="date"
                          value={formData.outing_date}
                          onChange={(e) => handleChange('outing_date', e.target.value)}
                          required
                          data-testid="outing-date-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="outing_time">Outing Time *</Label>
                        <Input
                          id="outing_time"
                          type="time"
                          value={formData.outing_time}
                          onChange={(e) => handleChange('outing_time', e.target.value)}
                          required
                          data-testid="outing-time-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="return_date">Return Date *</Label>
                        <Input
                          id="return_date"
                          type="date"
                          value={formData.return_date}
                          onChange={(e) => handleChange('return_date', e.target.value)}
                          required
                          data-testid="return-date-input"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="return_time">Return Time *</Label>
                        <Input
                          id="return_time"
                          type="time"
                          value={formData.return_time}
                          onChange={(e) => handleChange('return_time', e.target.value)}
                          required
                          data-testid="return-time-input"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="reason">Reason *</Label>
                      <Textarea
                        id="reason"
                        value={formData.reason}
                        onChange={(e) => handleChange('reason', e.target.value)}
                        placeholder="Enter reason for gatepass"
                        required
                        data-testid="reason-input"
                        rows={3}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Live Photo *</Label>
                      <PhotoCapture
                        onCapture={setCapturedPhoto}
                        capturedImage={capturedPhoto}
                      />
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      data-testid="submit-gatepass-btn"
                    >
                      Submit Request
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {loading ? (
              <div className="text-center py-12">Loading...</div>
            ) : gatepasses.length === 0 ? (
              <Card className="p-12 text-center" data-testid="no-gatepasses">
                <p className="text-muted-foreground">No gatepass requests yet</p>
                <p className="text-sm text-muted-foreground mt-2">Click "Create Gatepass" to get started</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-6" data-testid="gatepasses-list">
                {gatepasses.map((gatepass) => (
                  <Card key={gatepass.id} className="hover:shadow-md transition-shadow" data-testid={`gatepass-${gatepass.id}`}>
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-lg">Gatepass Request</CardTitle>
                          <CardDescription>
                            Created: {new Date(gatepass.created_at).toLocaleString()}
                          </CardDescription>
                        </div>
                        <StatusBadge status={gatepass.status} />
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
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
                      <div>
                        <p className="text-muted-foreground text-sm">Reason</p>
                        <p className="mt-1">{gatepass.reason}</p>
                      </div>
                      {gatepass.warden_remarks && (
                        <Alert>
                          <AlertDescription>
                            <strong>Warden Remarks:</strong> {gatepass.warden_remarks}
                          </AlertDescription>
                        </Alert>
                      )}
                      {gatepass.exit_time && (
                        <div className="text-sm">
                          <p className="text-muted-foreground">Exit Time: {new Date(gatepass.exit_time).toLocaleString()}</p>
                        </div>
                      )}
                      {gatepass.return_time_actual && (
                        <div className="text-sm">
                          <p className="text-muted-foreground">Return Time: {new Date(gatepass.return_time_actual).toLocaleString()}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="profile" className="space-y-6">
            <Card data-testid="profile-card">
              <CardHeader>
                <CardTitle>Profile Information</CardTitle>
                <CardDescription>Your registered details (read-only)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label className="text-muted-foreground">Full Name</Label>
                    <p className="font-medium mt-1">{user?.name}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Username</Label>
                    <p className="font-medium mt-1">{user?.username}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Hall Ticket</Label>
                    <p className="font-medium mt-1">{user?.hall_ticket}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Email</Label>
                    <p className="font-medium mt-1">{user?.email}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Mobile</Label>
                    <p className="font-medium mt-1">{user?.mobile}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Gender</Label>
                    <p className="font-medium mt-1 capitalize">{user?.gender}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Parent Name</Label>
                    <p className="font-medium mt-1">{user?.parent_name}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Parent Mobile</Label>
                    <p className="font-medium mt-1">{user?.parent_mobile}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};
