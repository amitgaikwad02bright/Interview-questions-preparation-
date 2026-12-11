import java.util.ArrayDeque;
import java.util.Deque;

public class InvertTree {
 public TreeNode invertTree(TreeNode root) {
    
    Deque<TreeNode> queue = new ArrayDeque<>();
    queue.add(root);

    while(!queue.isEmpty()) {
        TreeNode node = queue.poll();
        if(node.left != null) {
            queue.add(node.left);
        }
        if(node.right != null) {
            queue.add(node.right);
        }
        var tmp = node.left;
        node.left = node.right;
        node.right = tmp;
    }
    return root;
 } 
 
  public TreeNode invertTreeRecursive(TreeNode root) {
    if(root == null) {
        return null;
    }

    TreeNode tmp = root.left;
    root.left = root.right;
    root.right = tmp;
    invertTreeRecursive(root.left);
    invertTreeRecursive(root.right);
    return root;
  }
}
