import { pageUser } from "@/modules/auth/page-access";
import { CourseView } from "@/components/training/course-view";
export default async function CoursePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ leccion?: string }> }) {
  await pageUser("member");
  return <CourseView slug={(await params).slug} lessonId={(await searchParams).leccion} />;
}
