import { useParams } from 'next/navigation';
import EditRecipe from "~/app/_components/editRecipe";
import { HydrateClient } from '~/trpc/server';


export default async function EditRecipePage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug: id } = await params;

    return (
        <EditRecipe id={id} />
    );
}
