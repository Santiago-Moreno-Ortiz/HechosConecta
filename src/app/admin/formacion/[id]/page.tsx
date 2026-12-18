import { pageUser } from "@/modules/auth/page-access";
import { CourseView } from "@/components/training/course-view";
import "@/app/admin/multimedia/media.css";
export default async function PreviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ leccion?: string }> }) {
  await pageUser("admin");
  return <CourseView id={(await params).id} lessonId={(await searchParams).leccion} preview />;
}
