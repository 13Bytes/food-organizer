import EditRecipe from "~/app/_components/editRecipe";

export default async function EditRecipePage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug: id } = await params;

    return (
        <EditRecipe id={id} />
    );
}
