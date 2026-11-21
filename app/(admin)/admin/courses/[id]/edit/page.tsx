'use client';

import { useState, useEffect, use, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Check, Upload, Plus, Minus, FileText, Image, Presentation, Trash2, Shield, ExternalLink, Download, AlertCircle, Folder, FolderOpen, ArrowUpDown, ChevronDown, ChevronRight, Edit } from 'lucide-react';
import Card, { CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { courseService } from '@/services/courseService';
import { courseMaterialService } from '@/services/courseMaterialService';
import type { CourseMaterial, AccessLog } from '@/services/courseMaterialService';
import { imageUploadService } from '@/services/imageUploadService';
import api from '@/services/api';
import type { Course, CourseInstructor } from '@/types';

interface InstructorOption {
  id: number;
  name: string;
  email: string;
}

interface NewCourseMaterial {
  file: File;
  title: string;
  description: string;
  id: string; // temporary ID for UI
  folderPath?: string; // track folder structure
}

interface FolderOption {
  label: string;
  value: string;
}

export default function AdminEditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const courseId = Number(id);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [course, setCourse] = useState<Course | null>(null);
  const [instructors, setInstructors] = useState<InstructorOption[]>([]);
  const [selectedInstructors, setSelectedInstructors] = useState<number[]>([]);
  const [existingMaterials, setExistingMaterials] = useState<CourseMaterial[]>([]);
  const [newMaterials, setNewMaterials] = useState<NewCourseMaterial[]>([]);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [uploadingMaterials, setUploadingMaterials] = useState(false);
  const [courseImage, setCourseImage] = useState<File | null>(null);
  const [courseImagePreview, setCourseImagePreview] = useState<string>('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [availableFolders, setAvailableFolders] = useState<FolderOption[]>([]);
  const [selectedUploadFolder, setSelectedUploadFolder] = useState<string>('');
  const [form, setForm] = useState({
    title: '',
    description: '',
    price: '',
    category_id: '',
    status: 'published' as 'published' | 'archived',
    level: 'beginner' as 'beginner' | 'intermediate' | 'advanced',
    language: 'English',
    what_you_learn: '',
    requirements: '',
    thumbnail_url: '',
    total_lessons: '',
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [courseRes, instRes] = await Promise.all([
          courseService.getCourseById(courseId),
          api.get('/admin/users?role=instructor').catch(() => ({ data: { users: [] } })),
        ]);
        const c = courseRes.course;
        setCourse(c);
        setInstructors(instRes.data.users || []);
        setSelectedInstructors(c.instructors?.map((i: CourseInstructor) => i.id) || []);
        setForm({
          title: c.title || '',
          description: c.description || '',
          price: c.price?.toString() || '',
          category_id: c.category_id?.toString() || '',
          status: c.status || 'published',
          level: c.level || 'beginner',
          language: c.language || 'English',
          what_you_learn: c.what_you_learn || '',
          requirements: c.requirements || '',
          thumbnail_url: c.thumbnail_url || '',
          total_lessons: c.total_lessons?.toString() || '',
        });

        // Set image preview if exists
        if (c.thumbnail_url) {
          setCourseImagePreview(c.thumbnail_url);
        }

        // Fetch existing course materials
        try {
          setMaterialsLoading(true);
          const materialsRes = await courseMaterialService.getCourseMaterials(courseId);
          setExistingMaterials(materialsRes.materials || []);
          
          // Extract unique folders from existing materials
          const folders: Set<string> = new Set();
          materialsRes.materials?.forEach(material => {
            if (material.folder_path) {
              folders.add(material.folder_path);
            }
          });
          
          // Convert to options array
          const folderOptions: FolderOption[] = [
            { label: '📁 Root (No Folder)', value: '' }
          ];
          
          Array.from(folders).sort().forEach(folder => {
            folderOptions.push({
              label: `📁 ${folder}`,
              value: folder
            });
          });
          
          setAvailableFolders(folderOptions);
        } catch (error) {
          console.error('Failed to fetch course materials:', error);
          setExistingMaterials([]);
        } finally {
          setMaterialsLoading(false);
        }
      } catch {
        alert('Failed to load course');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [courseId]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const toggleInstructor = (instId: number) => {
    setSelectedInstructors((prev) =>
      prev.includes(instId) ? prev.filter((i) => i !== instId) : [...prev, instId]
    );
  };

  // Toggle folder expansion
  const toggleFolder = (folderPath: string) => {
    setExpandedFolders(prev => ({
      ...prev,
      [folderPath]: !prev[folderPath]
    }));
  };

  // Course Image Upload Functions
  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageError('');
    const validation = imageUploadService.validateImage(file);
    
    if (!validation.valid) {
      setImageError(validation.error || 'Invalid image');
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onload = (event) => {
      setCourseImagePreview(event.target?.result as string);
    };
    reader.readAsDataURL(file);

    setCourseImage(file);
    e.target.value = '';
  };

  const uploadCourseImage = async (): Promise<string | null> => {
    if (!courseImage) return null;

    try {
      setUploadingImage(true);
      const result = await imageUploadService.uploadImage(courseImage, 'course-thumbnails');
      return result.publicUrl;
    } catch (error: any) {
      const message = error?.response?.data?.error || 'Failed to upload image';
      setImageError(message);
      return null;
    } finally {
      setUploadingImage(false);
    }
  };

  const removeCourseImage = () => {
    setCourseImage(null);
    setCourseImagePreview('');
    setImageError('');
    setForm(prev => ({ ...prev, thumbnail_url: '' }));
  };

  // Course Materials Functions
  const processFiles = (files: FileList | File[], folderPath?: string) => {
    const newMats: NewCourseMaterial[] = [];
    const errors: string[] = [];

    Array.from(files).forEach(file => {
      const validation = courseMaterialService.validateFile(file);
      
      if (!validation.valid) {
        errors.push(`${file.name}: ${validation.error}`);
        return;
      }

      // Extract folder path from file.webkitRelativePath if available
      const relativePath = (file as any).webkitRelativePath || '';
      let materialFolderPath = folderPath;
      
      if (relativePath) {
        const pathParts = relativePath.split('/');
        if (pathParts.length > 1) {
          // Remove filename, keep folder path
          materialFolderPath = pathParts.slice(0, -1).join('/');
        }
      }

      const newMaterial: NewCourseMaterial = {
        file,
        title: file.name.replace(/\.[^/.]+$/, ''), // Remove extension
        description: '',
        id: Math.random().toString(36).substring(2, 15), // Temporary ID
        folderPath: materialFolderPath
      };

      newMats.push(newMaterial);
    });

    if (errors.length > 0) {
      alert(`Some files were skipped:\n${errors.join('\n')}`);
    }

    setNewMaterials(prev => [...prev, ...newMats]);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    // Use the selected folder for manual file uploads
    processFiles(files, selectedUploadFolder || undefined);
    e.target.value = ''; // Reset input
  };

  const handleFolderSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    processFiles(files);
    e.target.value = ''; // Reset input
  };

  // Drag and drop handlers
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (e.currentTarget === e.target) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const items = e.dataTransfer.items;
    const files: File[] = [];

    const processEntry = async (entry: any, path = '') => {
      if (entry.isFile) {
        return new Promise<void>((resolve) => {
          entry.file((file: File) => {
            Object.defineProperty(file, 'webkitRelativePath', {
              value: path + file.name,
              writable: false
            });
            files.push(file);
            resolve();
          });
        });
      } else if (entry.isDirectory) {
        const dirReader = entry.createReader();
        return new Promise<void>((resolve) => {
          dirReader.readEntries(async (entries: any[]) => {
            for (const entry of entries) {
              await processEntry(entry, path + entry.name + '/');
            }
            resolve();
          });
        });
      }
    };

    const processItems = async () => {
      if (items) {
        const promises = [];
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.kind === 'file') {
            const entry = item.webkitGetAsEntry();
            if (entry) {
              promises.push(processEntry(entry));
            }
          }
        }
        await Promise.all(promises);
      } else {
        const fileList = e.dataTransfer.files;
        files.push(...Array.from(fileList));
      }

      if (files.length > 0) {
        processFiles(files);
      }
    };

    processItems();
  };

  const updateNewMaterialTitle = (id: string, title: string) => {
    setNewMaterials(prev => 
      prev.map(material => 
        material.id === id ? { ...material, title } : material
      )
    );
  };

  const updateNewMaterialDescription = (id: string, description: string) => {
    setNewMaterials(prev => 
      prev.map(material => 
        material.id === id ? { ...material, description } : material
      )
    );
  };

  const updateNewMaterialFolder = (id: string, folderPath: string) => {
    setNewMaterials(prev => 
      prev.map(material => 
        material.id === id ? { ...material, folderPath: folderPath || undefined } : material
      )
    );
  };

  const addNewFolder = () => {
    const folderName = prompt('Enter new folder name:');
    if (folderName && folderName.trim()) {
      const trimmedName = folderName.trim();
      // Check if folder already exists
      const exists = availableFolders.some(f => f.value === trimmedName);
      if (!exists) {
        setAvailableFolders(prev => [...prev, { label: `📁 ${trimmedName}`, value: trimmedName }].sort((a, b) => {
          if (a.value === '') return -1;
          if (b.value === '') return 1;
          return a.label.localeCompare(b.label);
        }));
      }
      setSelectedUploadFolder(trimmedName);
    }
  };

  const removeNewMaterial = (id: string) => {
    setNewMaterials(prev => prev.filter(material => material.id !== id));
  };

  const reorderNewMaterial = (id: string, direction: 'up' | 'down') => {
    setNewMaterials(prev => {
      const index = prev.findIndex(m => m.id === id);
      if (index === -1) return prev;
      
      const newIndex = direction === 'up' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= prev.length) return prev;
      
      const newMats = [...prev];
      [newMats[index], newMats[newIndex]] = [newMats[newIndex], newMats[index]];
      return newMats;
    });
  };

  // Group new materials by folder
  const groupedNewMaterials = newMaterials.reduce((acc, material) => {
    const folder = material.folderPath || 'Root';
    if (!acc[folder]) {
      acc[folder] = [];
    }
    acc[folder].push(material);
    return acc;
  }, {} as Record<string, NewCourseMaterial[]>);

  const deleteExistingMaterial = async (materialId: number) => {
    if (!confirm('Are you sure you want to delete this material? This action cannot be undone.')) {
      return;
    }

    try {
      // Optimistically update UI first
      setExistingMaterials(prev => prev.filter(material => material.id !== materialId));
      
      // Then delete on backend
      await courseMaterialService.deleteMaterial(materialId);
      alert('Material deleted successfully');
    } catch (error) {
      console.error('Failed to delete material:', error);
      alert('Failed to delete material. Please try again.');
      
      // If delete fails, refetch materials to restore correct state
      try {
        const materialsRes = await courseMaterialService.getCourseMaterials(courseId);
        setExistingMaterials(materialsRes.materials || []);
      } catch (fetchError) {
        console.error('Failed to refetch materials:', fetchError);
      }
    }
  };

  const viewExistingMaterial = async (material: CourseMaterial) => {
    try {
      const tokenResponse = await courseMaterialService.getViewingToken(material.id);
      const urlResponse = await courseMaterialService.getSecureUrl(tokenResponse.token);
      
      // For DOC/DOCX/PPT/PPTX files, use online viewer
      if (['ppt', 'document'].includes(material.file_type)) {
        const fileUrl = encodeURIComponent(urlResponse.secureUrl);
        
        // Use Microsoft Office Online Viewer for better compatibility
        // This works for both PPT and DOC files
        const viewerUrl = `https://view.officeapps.live.com/op/view.aspx?src=${fileUrl}`;
        
        // Open in new tab
        window.open(viewerUrl, '_blank');
      } else {
        // For PDF and other files, open directly
        window.open(urlResponse.secureUrl, '_blank');
      }
    } catch (error) {
      console.error('Failed to view material:', error);
      alert('Failed to open material. Please try again.');
    }
  };

  const getFileIcon = (file: File) => {
    const type = courseMaterialService.getFileType(file.type);
    switch (type) {
      case 'pdf':
        return <FileText className="h-6 w-6 text-red-600" />;
      case 'ppt':
        return <Presentation className="h-6 w-6 text-orange-600" />;
      case 'image':
        return <Image className="h-6 w-6 text-green-600" />;
      default:
        return <FileText className="h-6 w-6 text-blue-600" />;
    }
  };

  const getExistingFileIcon = (fileType: string) => {
    switch (fileType) {
      case 'pdf':
        return <FileText className="h-6 w-6 text-red-600" />;
      case 'ppt':
        return <Presentation className="h-6 w-6 text-orange-600" />;
      case 'image':
        return <Image className="h-6 w-6 text-green-600" />;
      default:
        return <FileText className="h-6 w-6 text-blue-600" />;
    }
  };

  const uploadNewMaterials = async () => {
    if (newMaterials.length === 0) return;

    setUploadingMaterials(true);
    
    try {
      // Upload materials one by one with individual error tracking
      const uploadResults: CourseMaterial[] = [];
      const uploadErrors: Array<{
        fileName: string;
        error: string;
        fileSize: number;
        fileType: string;
      }> = [];

      for (let i = 0; i < newMaterials.length; i++) {
        const material = newMaterials[i];
        try {
          console.log(`Uploading material ${i + 1}/${newMaterials.length}: ${material.title}`);
          
          const result = await courseMaterialService.uploadMaterial(courseId, material.file, {
            title: material.title,
            description: material.description,
            folder_path: material.folderPath
          });
          
          uploadResults.push(result.material);
          console.log(`✓ Successfully uploaded: ${material.title}`);
        } catch (error: any) {
          console.error(`✗ Failed to upload ${material.title}:`, error);
          
          // Extract detailed error information
          const errorMessage = error?.response?.data?.message || 
                              error?.response?.data?.error || 
                              error?.message || 
                              'Unknown error';
          
          uploadErrors.push({
            fileName: material.title,
            error: errorMessage,
            fileSize: material.file.size,
            fileType: material.file.type
          });
        }
      }
      
      // Add successfully uploaded materials to existing materials
      if (uploadResults.length > 0) {
        setExistingMaterials(prev => [...prev, ...uploadResults]);
      }
      
      // Remove successfully uploaded materials from newMaterials
      if (uploadResults.length === newMaterials.length) {
        // All succeeded
        setNewMaterials([]);
        console.log('All new materials uploaded successfully');
      } else {
        // Some failed - keep only the failed ones
        const failedFileNames = uploadErrors.map(e => e.fileName);
        setNewMaterials(prev => prev.filter(m => failedFileNames.includes(m.title)));
      }
      
      // If there were errors, throw detailed error message
      if (uploadErrors.length > 0) {
        const errorDetails = uploadErrors.map(e => 
          `• ${e.fileName}: ${e.error}`
        ).join('\n');
        
        const error = new Error(
          `Failed to upload ${uploadErrors.length} of ${newMaterials.length} materials:\n${errorDetails}`
        );
        (error as any).uploadErrors = uploadErrors;
        (error as any).successCount = uploadResults.length;
        throw error;
      }
    } catch (error) {
      console.error('Material upload process error:', error);
      throw error; // Re-throw to handle in main submit
    } finally {
      setUploadingMaterials(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      
      let thumbnailUrl = form.thumbnail_url;

      // Step 0: Upload course image if provided
      if (courseImage) {
        const uploadedUrl = await uploadCourseImage();
        if (uploadedUrl) {
          thumbnailUrl = uploadedUrl;
        } else {
          alert('Failed to upload course image. Please try again.');
          return;
        }
      }
      
      // Step 1: Update course information
      await courseService.updateCourse(courseId, {
        title: form.title,
        description: form.description || undefined,
        price: form.price ? Number(form.price) : 0,
        category_id: form.category_id ? Number(form.category_id) : undefined,
        status: form.status,
        level: form.level,
        language: form.language,
        what_you_learn: form.what_you_learn || undefined,
        requirements: form.requirements || undefined,
        thumbnail_url: thumbnailUrl || undefined,
        total_lessons: form.total_lessons ? Number(form.total_lessons) : 0,
        instructor_ids: selectedInstructors,
      });

      // Step 2: Upload new materials if any
      if (newMaterials.length > 0) {
        try {
          await uploadNewMaterials();
          alert(`Course updated successfully with ${newMaterials.length} new materials uploaded!`);
          router.push('/admin/courses');
        } catch (materialError: any) {
          // Show detailed error message
          const errorMsg = materialError?.message || 'Unknown error occurred';
          const successCount = materialError?.successCount || 0;
          const totalCount = newMaterials.length;
          
          if (successCount > 0) {
            alert(
              `Course updated successfully!\n\n` +
              `✓ ${successCount} materials uploaded successfully\n` +
              `✗ ${totalCount - successCount} materials failed\n\n` +
              `${errorMsg}\n\n` +
              `The failed materials remain in the upload queue below. You can try uploading them again.`
            );
          } else {
            alert(
              `Course updated successfully, but all ${totalCount} materials failed to upload.\n\n` +
              `Error details:\n${errorMsg}\n\n` +
              `Please check the file sizes, types, and try again.`
            );
          }
          // Don't navigate away - let user retry
          return;
        }
      } else {
        alert('Course updated successfully!');
        router.push('/admin/courses');
      }
    } catch {
      alert('Failed to update course');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="size-8 animate-spin text-primary-500" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-2 bg-blue-100 rounded-xl">
            <Edit size={32} className="text-blue-600" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">Edit Course</h1>
            <p className="text-gray-600 mt-1">Update course information and content</p>
          </div>
        </div>
        <Button variant="ghost" onClick={() => router.back()}>Cancel</Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Course Information</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input label="Course Title" id="title" name="title" value={form.title} onChange={handleChange} required />
              <div className="space-y-1">
                <label htmlFor="description" className="block text-sm font-medium text-text-primary">Description</label>
                <textarea id="description" name="description" rows={4} value={form.description} onChange={handleChange}
                  className="w-full px-3 py-2 rounded-lg border border-border text-sm text-text-primary placeholder:text-text-placeholder focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>

              {/* Course Image Upload */}
              <div>
                <label className="block text-sm font-medium text-text-primary mb-2">
                  Course Thumbnail Image
                </label>
                
                {imageError && (
                  <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
                    <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-700">{imageError}</p>
                  </div>
                )}

                {!courseImagePreview ? (
                  <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary-500 transition-colors">
                    <input
                      type="file"
                      id="course-image"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleImageSelect}
                      className="hidden"
                      disabled={uploadingImage}
                    />
                    <label htmlFor="course-image" className="cursor-pointer">
                      <Image className="h-12 w-12 text-text-muted mx-auto mb-2" />
                      <h3 className="text-sm font-medium text-text-primary mb-1">
                        Upload Course Image
                      </h3>
                      <p className="text-xs text-text-muted mb-3">
                        Click to browse or drag and drop
                      </p>
                    </label>
                  </div>
                ) : (
                  <div className="border border-border rounded-lg p-4 space-y-3">
                    <div className="relative">
                      <img
                        src={courseImagePreview}
                        alt="Course thumbnail preview"
                        className="w-full h-48 object-cover rounded-lg"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={removeCourseImage}
                        className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 text-white"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    {courseImage && (
                      <div className="text-sm text-text-muted">
                        <p><strong>File:</strong> {courseImage.name}</p>
                        <p><strong>Size:</strong> {imageUploadService.formatFileSize(courseImage.size)}</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-2 text-xs text-text-muted bg-hover p-3 rounded-lg">
                  <strong>Requirements:</strong>
                  <ul className="list-disc list-inside mt-1 space-y-1">
                    <li>Supported formats: JPEG, PNG, WebP, GIF</li>
                    <li>Maximum file size: 5MB</li>
                    <li>Recommended dimensions: 1200x675px (16:9 aspect ratio)</li>
                  </ul>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Price (₹)" id="price" name="price" type="number" min="0" value={form.price} onChange={handleChange} />
                <div className="space-y-1">
                  <label htmlFor="status" className="block text-sm font-medium text-text-primary">Status</label>
                  <select id="status" name="status" value={form.status} onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg border border-border text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Course Details</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label htmlFor="level" className="block text-sm font-medium text-text-primary">Level</label>
                  <select id="level" name="level" value={form.level} onChange={handleChange}
                    className="w-full px-3 py-2 rounded-lg border border-border text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
                <Input label="Language" id="language" name="language" value={form.language} onChange={handleChange} />
                <Input label="Total Lessons" id="total_lessons" name="total_lessons" type="number" min="0" value={form.total_lessons} onChange={handleChange} />
              </div>
              <div className="space-y-1">
                <label htmlFor="what_you_learn" className="block text-sm font-medium text-text-primary">What You&apos;ll Learn</label>
                <textarea id="what_you_learn" name="what_you_learn" rows={3} value={form.what_you_learn} onChange={handleChange}
                  className="w-full px-3 py-2 rounded-lg border border-border text-sm text-text-primary placeholder:text-text-placeholder focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              <div className="space-y-1">
                <label htmlFor="requirements" className="block text-sm font-medium text-text-primary">Requirements</label>
                <textarea id="requirements" name="requirements" rows={3} value={form.requirements} onChange={handleChange}
                  className="w-full px-3 py-2 rounded-lg border border-border text-sm text-text-primary placeholder:text-text-placeholder focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Course Materials */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Shield className="h-5 w-5 text-blue-600" />
              <span>Course Materials</span>
            </CardTitle>
            <p className="text-sm text-text-muted mt-1">
              Manage secure course materials. Upload new files, view existing ones, or remove outdated materials.
            </p>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Existing Materials */}
            {materialsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary-500" />
                <span className="ml-2 text-sm text-text-muted">Loading materials...</span>
              </div>
            ) : existingMaterials.length > 0 ? (
              <div className="space-y-4">
                <h4 className="font-medium text-text-primary flex items-center space-x-2">
                  <FileText className="h-4 w-4" />
                  <span>Existing Materials ({existingMaterials.length})</span>
                </h4>
                
                {(() => {
                  // Helper function to extract numeric value for natural sorting
                  const extractNumericValue = (text: string): number => {
                    if (!text) return 0;
                    const match = text.match(/\d+/);
                    return match ? parseInt(match[0], 10) : 0;
                  };

                  // Group materials by folder
                  const groupedMaterials = existingMaterials.reduce((acc, material) => {
                    const folder = material.folder_path || 'Root';
                    if (!acc[folder]) {
                      acc[folder] = [];
                    }
                    acc[folder].push(material);
                    return acc;
                  }, {} as Record<string, CourseMaterial[]>);

                  // Sort folder names numerically
                  const sortedFolderPaths = Object.keys(groupedMaterials).sort((a, b) => {
                    // Root always comes first
                    if (a === 'Root') return -1;
                    if (b === 'Root') return 1;
                    
                    // Extract numeric values for natural sorting
                    const numA = extractNumericValue(a);
                    const numB = extractNumericValue(b);
                    
                    if (numA !== numB) {
                      return numA - numB;
                    }
                    
                    // Fall back to string comparison if numeric values are the same
                    return a.localeCompare(b);
                  });

                  return (
                    <div className="space-y-4">
                      {sortedFolderPaths.map((folderPath) => {
                        const isExpanded = expandedFolders[folderPath] !== false; // Default to expanded
                        const fileCount = groupedMaterials[folderPath].length;
                        
                        return (
                          <div key={folderPath} className="space-y-3">
                            {folderPath !== 'Root' && (
                              <button
                                type="button"
                                onClick={() => toggleFolder(folderPath)}
                                className="w-full flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-primary-50 to-primary-100/50 rounded-lg border border-primary-200 hover:border-primary-400 transition-all cursor-pointer"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-5 w-5 text-primary-600 flex-shrink-0" />
                                ) : (
                                  <ChevronRight className="h-5 w-5 text-primary-600 flex-shrink-0" />
                                )}
                                <Folder className="h-5 w-5 text-primary-600 flex-shrink-0" />
                                <div className="flex-1 text-left">
                                  <h4 className="font-semibold text-primary-900">{folderPath}</h4>
                                  <p className="text-xs text-primary-600 mt-0.5">
                                    {fileCount} file{fileCount !== 1 ? 's' : ''}
                                  </p>
                                </div>
                              </button>
                            )}
                            
                            {isExpanded && (
                              <div className="space-y-3">
                                {groupedMaterials[folderPath].map((material) => (
                                  <div
                                    key={material.id}
                                    className="border border-border rounded-lg p-4 space-y-3"
                                  >
                                    <div className="flex items-start justify-between">
                                      <div className="flex items-center space-x-3 flex-1">
                                        {getExistingFileIcon(material.file_type)}
                                        <div className="flex-1 min-w-0">
                                          <p className="font-medium text-text-primary truncate">
                                            {material.title}
                                          </p>
                                          <p className="text-sm text-text-muted">
                                            {material.file_name} • {courseMaterialService.formatFileSize(material.file_size)}
                                          </p>
                                          {material.description && (
                                            <p className="text-sm text-text-muted mt-1 line-clamp-2">
                                              {material.description}
                                            </p>
                                          )}
                                          <p className="text-xs text-text-muted mt-1">
                                            Uploaded by {material.uploaded_by_name} • {courseMaterialService.formatDate(material.created_at)}
                                          </p>
                                        </div>
                                      </div>
                                      <div className="flex items-center space-x-2">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          onClick={() => viewExistingMaterial(material)}
                                          className="flex items-center space-x-1"
                                        >
                                          <ExternalLink className="h-4 w-4" />
                                          <span>View</span>
                                        </Button>
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => deleteExistingMaterial(material.id)}
                                          className="text-red-600 hover:bg-red-50"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="text-center py-6 border border-dashed border-border rounded-lg">
                <FileText className="h-12 w-12 text-text-muted mx-auto mb-2" />
                <p className="text-sm text-text-muted">No materials uploaded yet</p>
              </div>
            )}

            {/* Upload New Materials */}
            <div className="space-y-4">
              <h4 className="font-medium text-text-primary flex items-center space-x-2">
                <Upload className="h-4 w-4" />
                <span>Add New Materials</span>
              </h4>

              {/* File Upload Area with Drag & Drop */}
              <div 
                className={`border-2 border-dashed rounded-lg p-6 text-center transition-all ${
                  isDragging 
                    ? 'border-primary-500 bg-primary-50 scale-[1.02]' 
                    : 'border-border hover:border-primary-500'
                }`}
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  id="new-course-materials"
                  multiple
                  accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,.jpg,.jpeg,.png,.webp,.gif"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <input
                  ref={folderInputRef}
                  type="file"
                  id="new-course-materials-folder"
                  multiple
                  // @ts-ignore - webkitdirectory is not in TS types but widely supported
                  webkitdirectory="true"
                  directory="true"
                  onChange={handleFolderSelect}
                  className="hidden"
                />
                
                {isDragging ? (
                  <div className="py-4">
                    <FolderOpen className="h-16 w-16 text-primary-500 mx-auto mb-4 animate-bounce" />
                    <h3 className="text-lg font-medium text-primary-500 mb-2">
                      Drop files or folders here
                    </h3>
                    <p className="text-sm text-text-muted">
                      Release to upload
                    </p>
                  </div>
                ) : (
                  <>
                    <Upload className="h-8 w-8 text-text-muted mx-auto mb-3" />
                    <h3 className="text-sm font-medium text-text-primary mb-2">
                      Upload New Materials
                    </h3>
                    <p className="text-xs text-text-muted mb-4">
                      Drag and drop files or folders here
                    </p>
                    
                    {/* Folder Selection for Manual File Upload */}
                    <div className="mb-4 max-w-2xl mx-auto bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-200">
                      <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                        <Folder className="h-4 w-4 text-blue-600" />
                        Select Destination Folder
                      </label>
                      <div className="flex gap-3">
                        <div className="flex-1 relative">
                          <select
                            value={selectedUploadFolder}
                            onChange={(e) => setSelectedUploadFolder(e.target.value)}
                            className="w-full px-4 py-2.5 text-sm rounded-lg border-2 border-blue-200 bg-white text-gray-800 font-medium shadow-sm hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all cursor-pointer appearance-none pr-10"
                            style={{
                              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%232563eb'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`,
                              backgroundRepeat: 'no-repeat',
                              backgroundPosition: 'right 0.75rem center',
                              backgroundSize: '1.25rem'
                            }}
                          >
                            {availableFolders.map(folder => (
                              <option key={folder.value} value={folder.value}>
                                {folder.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={addNewFolder}
                          title="Create new folder"
                          className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-blue-50 border-2 border-blue-200 hover:border-blue-400 text-blue-700 font-medium shadow-sm transition-all"
                        >
                          <Plus className="h-4 w-4" />
                          <span>New Folder</span>
                        </Button>
                      </div>
                      <p className="text-xs text-gray-600 mt-3 flex items-start gap-2">
                        <span className="text-blue-600 flex-shrink-0">ℹ️</span>
                        <span>Files uploaded via &quot;Choose Files&quot; button will be organized in the selected folder</span>
                      </p>
                    </div>
                    
                    <div className="flex items-center justify-center gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center gap-2"
                      >
                        <FileText className="h-4 w-4" />
                        Choose Files
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => folderInputRef.current?.click()}
                        className="flex items-center gap-2"
                      >
                        <Folder className="h-4 w-4" />
                        Choose Folder
                      </Button>
                    </div>
                  </>
                )}
              </div>

              <div className="text-xs text-text-muted bg-hover p-3 rounded-lg">
                <strong>Supported formats:</strong> PDF, PPT, Word documents, Images (JPEG, PNG, WebP, GIF)
                <br />
                <strong>Maximum file size:</strong> 100MB per file
                <br />
                <strong>Folder upload:</strong> All files within the folder will be uploaded while preserving the structure
              </div>

              {/* New Materials List - Grouped by Folder */}
              {newMaterials.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h5 className="font-medium text-text-primary flex items-center space-x-2">
                      <Plus className="h-4 w-4" />
                      <span>New Materials to Upload ({newMaterials.length})</span>
                    </h5>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (confirm('Remove all new materials?')) {
                          setNewMaterials([]);
                        }
                      }}
                      className="text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Clear All
                    </Button>
                  </div>
                  
                  {Object.keys(groupedNewMaterials).map((folderPath) => (
                    <div key={folderPath} className="space-y-2">
                      {folderPath !== 'Root' && (
                        <div className="flex items-center gap-2 text-sm font-medium text-text-primary bg-hover px-3 py-2 rounded-lg">
                          <Folder className="h-4 w-4 text-primary-500" />
                          <span>{folderPath}</span>
                          <span className="text-xs text-text-muted">
                            ({groupedNewMaterials[folderPath].length} files)
                          </span>
                        </div>
                      )}
                      
                      {groupedNewMaterials[folderPath].map((material) => {
                        const materialIndex = newMaterials.findIndex(m => m.id === material.id);
                        return (
                          <div
                            key={material.id}
                            className="border border-border rounded-lg p-4 space-y-3 bg-primary-50"
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-center space-x-3 flex-1">
                                {getFileIcon(material.file)}
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-text-primary truncate">
                                    {material.file.name}
                                  </p>
                                  <p className="text-sm text-text-muted">
                                    {courseMaterialService.formatFileSize(material.file.size)}
                                    {material.folderPath && material.folderPath !== 'Root' && (
                                      <span className="ml-2 text-xs">
                                        📁 {material.folderPath}
                                      </span>
                                    )}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => reorderNewMaterial(material.id, 'up')}
                                  disabled={materialIndex === 0}
                                  title="Move up"
                                  className="px-2"
                                >
                                  <ArrowUpDown className="h-4 w-4 rotate-180" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => reorderNewMaterial(material.id, 'down')}
                                  disabled={materialIndex === newMaterials.length - 1}
                                  title="Move down"
                                  className="px-2"
                                >
                                  <ArrowUpDown className="h-4 w-4" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeNewMaterial(material.id)}
                                  className="text-red-600 hover:bg-red-50 px-2"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-sm font-medium text-text-primary mb-1">
                                  Title *
                                </label>
                                <Input
                                  value={material.title}
                                  onChange={(e) => updateNewMaterialTitle(material.id, e.target.value)}
                                  placeholder="Enter material title"
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-text-primary mb-1">
                                  Description
                                </label>
                                <Input
                                  value={material.description}
                                  onChange={(e) => updateNewMaterialDescription(material.id, e.target.value)}
                                  placeholder="Optional description"
                                />
                              </div>
                            </div>
                            
                            {/* Folder selection for individual material */}
                            <div>
                              <label className="block text-sm font-medium text-text-primary mb-2 flex items-center gap-2">
                                <Folder className="h-4 w-4 text-blue-600" />
                                Destination Folder
                              </label>
                              <div className="relative">
                                <select
                                  value={material.folderPath || ''}
                                  onChange={(e) => updateNewMaterialFolder(material.id, e.target.value)}
                                  className="w-full px-4 py-2.5 text-sm rounded-lg border-2 border-gray-200 bg-white text-gray-800 font-medium hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all cursor-pointer appearance-none pr-10"
                                  style={{
                                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%232563eb'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`,
                                    backgroundRepeat: 'no-repeat',
                                    backgroundPosition: 'right 0.75rem center',
                                    backgroundSize: '1.25rem'
                                  }}
                                >
                                  {availableFolders.map(folder => (
                                    <option key={folder.value} value={folder.value}>
                                      {folder.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <p className="text-xs text-gray-500 mt-1.5 flex items-center gap-1">
                                <span className="text-blue-500">📂</span>
                                This material will be stored in the selected folder
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Assigned Instructors</CardTitle>
              <span className="text-xs text-text-muted">{selectedInstructors.length} selected</span>
            </div>
          </CardHeader>
          <CardContent>
            {instructors.length === 0 ? (
              <p className="text-sm text-text-muted">No instructors available.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {instructors.map((inst) => {
                  const isSelected = selectedInstructors.includes(inst.id);
                  return (
                    <button key={inst.id} type="button" onClick={() => toggleInstructor(inst.id)}
                      className={`w-full flex items-center justify-between p-3 rounded-lg border transition-colors ${
                        isSelected ? 'border-primary-500 bg-primary-50' : 'border-border hover:bg-hover'
                      }`}>
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                          isSelected ? 'bg-primary-500 text-text-white' : 'bg-dark-100 text-dark-400'
                        }`}>{inst.name[0]}</div>
                        <div className="text-left">
                          <p className="text-sm font-medium text-text-primary">{inst.name}</p>
                          <p className="text-xs text-text-muted">{inst.email}</p>
                        </div>
                      </div>
                      {isSelected && <Check size={18} className="text-primary-500" />}
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={saving || uploadingMaterials || uploadingImage} className="gap-2">
            {saving || uploadingMaterials || uploadingImage ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                {uploadingImage ? 'Uploading Image...' : uploadingMaterials ? 'Uploading Materials...' : 'Saving Changes...'}
              </>
            ) : (
              <>
                Save Changes
                {newMaterials.length > 0 && (
                  <span className="text-xs bg-white/20 px-2 py-1 rounded">
                    +{newMaterials.length} files
                  </span>
                )}
              </>
            )}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
