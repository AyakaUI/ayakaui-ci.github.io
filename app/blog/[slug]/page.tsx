import Navbar from "@/components/Navbar/Navbar";
import Footer from "@/components/Footer/Footer";

import BlogPost from "@/components/Blog/BlogPost";

import {
 getBlogPost,
 getBlogPosts
} from "@/lib/api";


export async function generateStaticParams() {
 const posts = await getBlogPosts();
 return posts.map((post) => ({
   slug: post.slug,
 }));
}

export default async function BlogPostPage({
 params
}:{
 params:Promise<{
  slug:string
 }>
}){
 const {
  slug
 } = await params;

 const post =
  await getBlogPost(slug);

 if (!post) {
   return (
     <>
       <Navbar />
       <main>
         <h1
           style={{
             textAlign: "center",
             padding: "180px 20px 100px"
           }}
         >
           Post not found
         </h1>
       </main>
       <Footer />
     </>
   );
 }

 // TypeScript narrowing doesn't work with async functions returning union types
 const typedPost = post as NonNullable<typeof post>;

 return (
   <>
     <Navbar />
     <main>
       <BlogPost post={typedPost} />
     </main>
     <Footer />
   </>
 );
}