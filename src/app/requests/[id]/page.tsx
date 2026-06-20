import { redirect } from 'next/navigation'

interface Props {
  params: { id: string }
}

export default function RequestDetailPage({ params }: Props) {
  redirect(`/admin/requests/${params.id}`)
}
