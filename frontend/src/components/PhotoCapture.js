import React, { useRef, useState, useCallback } from 'react';
import Webcam from 'react-webcam';
import { Button } from '@/components/ui/button';
import { Camera, RotateCw } from 'lucide-react';

export const PhotoCapture = ({ onCapture, capturedImage }) => {
  const webcamRef = useRef(null);
  const [facingMode, setFacingMode] = useState('user');

  const capture = useCallback(() => {
    const imageSrc = webcamRef.current.getScreenshot();
    if (imageSrc) {
      onCapture(imageSrc);
    }
  }, [webcamRef, onCapture]);

  const switchCamera = () => {
    setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
  };

  const videoConstraints = {
    width: 640,
    height: 480,
    facingMode: facingMode
  };

  return (
    <div className="space-y-4">
      {capturedImage ? (
        <div className="space-y-4">
          <img
            src={capturedImage}
            alt="Captured"
            className="w-full rounded-xl border"
            data-testid="captured-photo"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => onCapture(null)}
            className="w-full"
            data-testid="retake-photo-btn"
          >
            <RotateCw className="mr-2 h-4 w-4" />
            Retake Photo
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative rounded-xl overflow-hidden border">
            <Webcam
              audio={false}
              ref={webcamRef}
              screenshotFormat="image/jpeg"
              videoConstraints={videoConstraints}
              className="w-full"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              onClick={capture}
              className="flex-1"
              data-testid="capture-photo-btn"
            >
              <Camera className="mr-2 h-4 w-4" />
              Capture Photo
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={switchCamera}
              data-testid="switch-camera-btn"
            >
              <RotateCw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
