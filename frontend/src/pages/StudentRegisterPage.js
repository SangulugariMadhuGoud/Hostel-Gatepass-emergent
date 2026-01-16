import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const StudentRegisterPage = () => {
  const [formData, setFormData] = useState({
    name: '',
    hall_ticket: '',
    student_mobile: '',
    student_email: '',
    parent_name: '',
    parent_mobile: '',
    gender: '',
    password: '',
    confirm_password: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [generatedUsername, setGeneratedUsername] = useState('');
  const navigate = useNavigate();

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirm_password) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(`${API}/auth/register-student`, {
        name: formData.name,
        hall_ticket: formData.hall_ticket,
        student_mobile: formData.student_mobile,
        student_email: formData.student_email,
        parent_name: formData.parent_name,
        parent_mobile: formData.parent_mobile,
        gender: formData.gender,
        password: formData.password
      });

      setGeneratedUsername(response.data.username);
      setSuccess(true);
      toast.success('Registration successful!');
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed');
      toast.error(err.response?.data?.detail || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <Card className="w-full max-w-md border-2 shadow-xl" data-testid="registration-success-card">
          <CardHeader>
            <CardTitle className="text-2xl text-center">Registration Successful!</CardTitle>
            <CardDescription className="text-center">
              Your account has been created
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert className="border-emerald-200 bg-emerald-50">
              <AlertDescription className="space-y-2">
                <p className="font-semibold">Your username is:</p>
                <p className="text-lg font-mono font-bold" data-testid="generated-username">{generatedUsername}</p>
                <p className="text-sm mt-2">Please save this username. You'll need it to log in.</p>
              </AlertDescription>
            </Alert>

            <Alert>
              <AlertDescription>
                Your account is pending admin approval. You will receive an email once approved.
              </AlertDescription>
            </Alert>

            <Button
              onClick={() => navigate('/login')}
              className="w-full h-11"
              data-testid="go-to-login-btn"
            >
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 bg-background">
      <div className="max-w-2xl mx-auto py-8">
        <Link
          to="/login"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-6"
          data-testid="back-to-login-link"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Login
        </Link>

        <Card className="border-2 shadow-xl" data-testid="student-register-card">
          <CardHeader>
            <CardTitle className="text-3xl">Student Registration</CardTitle>
            <CardDescription>Fill in your details to create an account</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <Alert variant="destructive" data-testid="register-error">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    required
                    data-testid="name-input"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="hall_ticket">Hall Ticket Number *</Label>
                  <Input
                    id="hall_ticket"
                    value={formData.hall_ticket}
                    onChange={(e) => handleChange('hall_ticket', e.target.value.toUpperCase())}
                    required
                    data-testid="hall-ticket-input"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="student_email">Student Email *</Label>
                  <Input
                    id="student_email"
                    type="email"
                    value={formData.student_email}
                    onChange={(e) => handleChange('student_email', e.target.value)}
                    required
                    data-testid="student-email-input"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="student_mobile">Student Mobile *</Label>
                  <Input
                    id="student_mobile"
                    type="tel"
                    value={formData.student_mobile}
                    onChange={(e) => handleChange('student_mobile', e.target.value)}
                    required
                    data-testid="student-mobile-input"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="parent_name">Parent Name *</Label>
                  <Input
                    id="parent_name"
                    value={formData.parent_name}
                    onChange={(e) => handleChange('parent_name', e.target.value)}
                    required
                    data-testid="parent-name-input"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="parent_mobile">Parent Mobile *</Label>
                  <Input
                    id="parent_mobile"
                    type="tel"
                    value={formData.parent_mobile}
                    onChange={(e) => handleChange('parent_mobile', e.target.value)}
                    required
                    data-testid="parent-mobile-input"
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="gender">Gender *</Label>
                  <Select
                    value={formData.gender}
                    onValueChange={(value) => handleChange('gender', value)}
                    required
                  >
                    <SelectTrigger data-testid="gender-select" className="h-11">
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male" data-testid="gender-male">Male</SelectItem>
                      <SelectItem value="female" data-testid="gender-female">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="border-t pt-6">
                <h3 className="text-lg font-semibold mb-4">Set Password</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="password">Password *</Label>
                    <Input
                      id="password"
                      type="password"
                      value={formData.password}
                      onChange={(e) => handleChange('password', e.target.value)}
                      required
                      data-testid="password-input"
                      className="h-11"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirm_password">Confirm Password *</Label>
                    <Input
                      id="confirm_password"
                      type="password"
                      value={formData.confirm_password}
                      onChange={(e) => handleChange('confirm_password', e.target.value)}
                      required
                      data-testid="confirm-password-input"
                      className="h-11"
                    />
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-11"
                disabled={loading}
                data-testid="register-submit-btn"
              >
                {loading ? (
                  'Registering...'
                ) : (
                  <>
                    <UserPlus className="mr-2 h-4 w-4" />
                    Register
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
