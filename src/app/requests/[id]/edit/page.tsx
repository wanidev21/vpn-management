import { redirect } from 'next/navigation'

interface Props {
  params: { id: string }
}

export default function RequestEditPage({ params }: Props) {
  redirect(`/admin/requests/${params.id}/edit`)
}
