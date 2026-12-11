import java.util.ArrayDeque;
import java.util.Queue;

public class MaxDepthTree {
    public int maxDepthRecursive(TreeNode root) {
        if(root == null) {
            return 0;
        } 
        return Math.max(1 + maxDepthRecursive(root.left), 1+  maxDepthRecursive(root.right));
    }
     public int maxDepth(TreeNode root) {
       Queue<TreeNode> queue = new ArrayDeque<>();
       if(root == null) 
        return 0;
       queue.add(root);
       int depth = 0;
       int time = 1;
       while(!queue.isEmpty()) {
        int size = queue.size();
        for(int i=0; i<size; i++) {
time++;
        TreeNode node = queue.poll();
        
        if(node.left != null) {
            queue.add(node.left);
        }
        if(node.right != null) {
            queue.add(node.right);
        }
        }
        depth++;

       }
       System.out.println(time);
       return depth;
    }
}
