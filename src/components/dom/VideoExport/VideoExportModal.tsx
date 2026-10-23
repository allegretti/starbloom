import React, { useState, useEffect } from 'react';
import {
  ModalBackdrop,
  ModalDialog,
  ModalHeader,
  CloseButton,
  FormGroup,
  SegmentedControl,
  SegmentOption,
  ModalFooter,
  CancelButton,
  StartRecordButton,
} from './VideoExport.style';

export interface VideoExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStart: (options: { fps: 30 | 60; format: 'mp4' | 'webm' }) => void;
}

export function VideoExportModal({ isOpen, onClose, onStart }: VideoExportModalProps) {
  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4');
  const [fps, setFps] = useState<30 | 60>(60);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleStart = () => {
    onStart({ fps, format });
    onClose();
  };

  return (
    <ModalBackdrop
      data-testid='video-export-backdrop'
      onClick={onClose}
    >
      <ModalDialog
        data-testid='video-export-dialog'
        role='dialog'
        aria-modal='true'
        aria-labelledby='video-export-title'
        onClick={(e) => e.stopPropagation()}
      >
        <ModalHeader>
          <h2 id='video-export-title'>
            <svg
              width='18'
              height='18'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              strokeLinecap='round'
              strokeLinejoin='round'
              aria-hidden='true'
            >
              <polygon points='23 7 16 12 23 17 23 7' />
              <rect x='1' y='5' width='15' height='14' rx='2' ry='2' />
            </svg>
            Export Scene Video
          </h2>
          <CloseButton type='button' onClick={onClose} aria-label='Close modal' data-testid='close-modal-button'>
            &times;
          </CloseButton>
        </ModalHeader>

        <FormGroup>
          <label id='video-format-label'>Output Format</label>
          <SegmentedControl role='radiogroup' aria-labelledby='video-format-label'>
            <SegmentOption
              type='button'
              role='radio'
              aria-checked={format === 'mp4'}
              $active={format === 'mp4'}
              onClick={() => setFormat('mp4')}
              data-testid='format-mp4-button'
            >
              MP4 (H.264)
            </SegmentOption>
            <SegmentOption
              type='button'
              role='radio'
              aria-checked={format === 'webm'}
              $active={format === 'webm'}
              onClick={() => setFormat('webm')}
              data-testid='format-webm-button'
            >
              WebM
            </SegmentOption>
          </SegmentedControl>
        </FormGroup>

        <FormGroup>
          <label id='video-fps-label'>Framerate</label>
          <SegmentedControl role='radiogroup' aria-labelledby='video-fps-label'>
            <SegmentOption
              type='button'
              role='radio'
              aria-checked={fps === 60}
              $active={fps === 60}
              onClick={() => setFps(60)}
              data-testid='fps-60-button'
            >
              60 FPS (Ultra Smooth)
            </SegmentOption>
            <SegmentOption
              type='button'
              role='radio'
              aria-checked={fps === 30}
              $active={fps === 30}
              onClick={() => setFps(30)}
              data-testid='fps-30-button'
            >
              30 FPS (Standard)
            </SegmentOption>
          </SegmentedControl>
        </FormGroup>

        <p style={{ margin: 0, fontSize: '0.74rem', color: '#94a3b8', lineHeight: 1.4 }}>
          Recording captures the WebGL Canvas directly in real-time. You can rotate the 3D scene, inspect nodes, or play commits while recording.
        </p>

        <ModalFooter>
          <CancelButton type='button' onClick={onClose}>
            Cancel
          </CancelButton>
          <StartRecordButton type='button' onClick={handleStart} data-testid='confirm-start-record-button'>
            <svg
              width='12'
              height='12'
              viewBox='0 0 24 24'
              fill='currentColor'
              aria-hidden='true'
            >
              <circle cx='12' cy='12' r='10' />
            </svg>
            Start Recording
          </StartRecordButton>
        </ModalFooter>
      </ModalDialog>
    </ModalBackdrop>
  );
}

export default VideoExportModal;
