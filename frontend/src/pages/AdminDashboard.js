import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { LogOut, Users, CheckCircle, XCircle, Download, Upload, Plus } from 'lucide-react';
import { toast } from 'sonner';

export const AdminDashboard = () => {
  const { user, logout, token, API } = useAuth();
  const [pendingStudents, setPendingStudents] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [banners, setBanners] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [showBannerDialog, setShowBannerDialog] = useState(false);
  const [bannerData, setBannerData] = useState({ title: '', description: '', image: null });
  const [filter, setFilter] = useState({ status: '', gender: '' });

  useEffect(() => {
    fetchPendingStudents();
    fetchAllUsers();
    fetchBanners();
    fetchAnalytics();
  }, []);

  const fetchPendingStudents = async () => {
    try {
      const response = await axios.get(`${API}/admin/pending-students`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPendingStudents(response.data);
    } catch (error) {
      console.error('Failed to fetch pending students', error);
    }
  };

  const fetchAllUsers = async () => {
    try {
      const response = await axios.get(`${API}/admin/all-users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAllUsers(response.data);
    } catch (error) {
      console.error('Failed to fetch users', error);
    }
  };

  const fetchBanners = async () => {
    try {
      const response = await axios.get(`${API}/admin/banners`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setBanners(response.data);
    } catch (error) {
      console.error('Failed to fetch banners', error);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const params = {};
      if (filter.status) params.status = filter.status;
      if (filter.gender) params.gender = filter.gender;
      
      const response = await axios.get(`${API}/admin/analytics`, {
        headers: { Authorization: `Bearer ${token}` },
        params
      });
      setAnalytics(response.data);
    } catch (error) {
      console.error('Failed to fetch analytics', error);
    }
  };

  const handleApproveStudent = async (userId, status) => {
    try {
      await axios.post(
        `${API}/admin/approve-student`,
        { user_id: userId, status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`Student ${status}`);
      fetchPendingStudents();
      fetchAllUsers();
    } catch (error) {
      toast.error('Action failed');
    }
  };

  const handleCreateBanner = async (e) => {
    e.preventDefault();
    if (!bannerData.image) {
      toast.error('Please select an image');
      return;
    }

    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        await axios.post(
          `${API}/admin/banner`,
          {
            title: bannerData.title,
            description: bannerData.description,
            image_data: reader.result
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.success('Banner created');
        setShowBannerDialog(false);
        setBannerData({ title: '', description: '', image: null });
        fetchBanners();
      };
      reader.readAsDataURL(bannerData.image);
    } catch (error) {
      toast.error('Failed to create banner');
    }
  };

  const handleToggleBanner = async (bannerId) => {
    try {
      const formData = new FormData();
      formData.append('banner_id', bannerId);
      await axios.post(`${API}/admin/banner/toggle`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Banner toggled');
      fetchBanners();
    } catch (error) {
      toast.error('Failed to toggle banner');
    }
  };

  const handleExport = async () => {
    try {
      const params = {};
      if (filter.status) params.status = filter.status;
      if (filter.gender) params.gender = filter.gender;
      
      const response = await axios.get(`${API}/admin/export-excel`, {
        headers: { Authorization: `Bearer ${token}` },
        params
      });
      toast.success('Export completed: ' + response.data.filename);
    } catch (error) {
      toast.error('Export failed');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div>
              <h1 className="text-2xl font-bold font-heading" data-testid="admin-dashboard-title">
                Admin Portal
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
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="pending" data-testid="pending-tab">
              Pending ({pendingStudents.length})
            </TabsTrigger>
            <TabsTrigger value="users" data-testid="users-tab">Users</TabsTrigger>
            <TabsTrigger value="banners" data-testid="banners-tab">Banners</TabsTrigger>
            <TabsTrigger value="analytics" data-testid="analytics-tab">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">Pending Student Approvals</h2>
              <p className="text-muted-foreground">Review and approve student registrations</p>
            </div>

            {pendingStudents.length === 0 ? (
              <Card className="p-12 text-center" data-testid="no-pending">
                <p className="text-muted-foreground">No pending approvals</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-6" data-testid="pending-list">
                {pendingStudents.map((student) => (
                  <Card key={student.id} data-testid={`student-${student.id}`}>
                    <CardHeader>
                      <CardTitle>{student.name}</CardTitle>
                      <CardDescription>Hall Ticket: {student.hall_ticket}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Email</p>
                          <p className="font-medium">{student.email}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Mobile</p>
                          <p className="font-medium">{student.mobile}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Gender</p>
                          <p className="font-medium capitalize">{student.gender}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Parent Name</p>
                          <p className="font-medium">{student.parent_name}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          onClick={() => handleApproveStudent(student.id, 'approved')}
                          className="flex-1"
                          data-testid={`approve-${student.id}`}
                        >
                          <CheckCircle className="mr-2 h-4 w-4" />
                          Approve
                        </Button>
                        <Button
                          onClick={() => handleApproveStudent(student.id, 'rejected')}
                          variant="destructive"
                          className="flex-1"
                          data-testid={`reject-${student.id}`}
                        >
                          <XCircle className="mr-2 h-4 w-4" />
                          Reject
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="users" className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">User Management</h2>
              <p className="text-muted-foreground">View all users in the system</p>
            </div>

            <div className="grid grid-cols-1 gap-4" data-testid="users-list">
              {allUsers.map((usr) => (
                <Card key={usr.id} data-testid={`user-${usr.id}`}>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold">{usr.name}</p>
                        <p className="text-sm text-muted-foreground">Role: {usr.role}</p>
                        <p className="text-sm text-muted-foreground">Email: {usr.email}</p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        usr.is_approved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {usr.is_approved ? 'Active' : 'Pending'}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="banners" className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold mb-2">Banner Management</h2>
                <p className="text-muted-foreground">Manage announcements for students</p>
              </div>
              <Dialog open={showBannerDialog} onOpenChange={setShowBannerDialog}>
                <DialogTrigger asChild>
                  <Button data-testid="create-banner-btn">
                    <Plus className="mr-2 h-4 w-4" />
                    Create Banner
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Banner</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreateBanner} className="space-y-4">
                    <div className="space-y-2">
                      <Label>Title</Label>
                      <Input
                        value={bannerData.title}
                        onChange={(e) => setBannerData({...bannerData, title: e.target.value})}
                        required
                        data-testid="banner-title-input"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Description</Label>
                      <Input
                        value={bannerData.description}
                        onChange={(e) => setBannerData({...bannerData, description: e.target.value})}
                        required
                        data-testid="banner-description-input"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Image</Label>
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setBannerData({...bannerData, image: e.target.files[0]})}
                        required
                        data-testid="banner-image-input"
                      />
                    </div>
                    <Button type="submit" className="w-full" data-testid="submit-banner-btn">
                      Create Banner
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid grid-cols-1 gap-4" data-testid="banners-list">
              {banners.map((banner) => (
                <Card key={banner.id} data-testid={`banner-${banner.id}`}>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold">{banner.title}</p>
                        <p className="text-sm text-muted-foreground">{banner.description}</p>
                      </div>
                      <Button
                        onClick={() => handleToggleBanner(banner.id)}
                        variant={banner.is_active ? 'default' : 'outline'}
                        size="sm"
                        data-testid={`toggle-banner-${banner.id}`}
                      >
                        {banner.is_active ? 'Active' : 'Inactive'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold mb-2">Analytics & Reports</h2>
                <p className="text-muted-foreground">View system statistics and export data</p>
              </div>
              <Button onClick={handleExport} data-testid="export-btn">
                <Download className="mr-2 h-4 w-4" />
                Export Excel
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6" data-testid="analytics-stats">
              <Card>
                <CardHeader>
                  <CardTitle>Total Students</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold" data-testid="total-students">{analytics.total_students || 0}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Students Inside</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold" data-testid="students-inside">{analytics.students_inside || 0}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Students Outside</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold" data-testid="students-outside">{analytics.students_outside || 0}</p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Filters</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <Select value={filter.status} onValueChange={(value) => setFilter({...filter, status: value})}>
                      <SelectTrigger data-testid="status-filter">
                        <SelectValue placeholder="All statuses" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">All</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="approved">Approved</SelectItem>
                        <SelectItem value="rejected">Rejected</SelectItem>
                        <SelectItem value="out">Out</SelectItem>
                        <SelectItem value="returned">Returned</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Gender</Label>
                    <Select value={filter.gender} onValueChange={(value) => setFilter({...filter, gender: value})}>
                      <SelectTrigger data-testid="gender-filter">
                        <SelectValue placeholder="All genders" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">All</SelectItem>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button onClick={fetchAnalytics} data-testid="apply-filters-btn">
                  Apply Filters
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};
