public class LeastCommonAncestorBinarySearchTree {
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        if (p.val < root.val && q.val < root.val) {
            // both p,q less then currnode, then its left side
            return lowestCommonAncestor(root.left, p, q);
        } else if (p.val > root.val && q.val > root.val) {
            // both p,q greater then currnode, then its right side
            return lowestCommonAncestor(root.right, p, q);
        }
        // curr node is common
        return root;
    }

    public TreeNode lowestCommonAncestorIterative(TreeNode root, TreeNode p, TreeNode q) {
        TreeNode currentNode = root;
        while (currentNode != null) {
            System.out.println("current node "+currentNode.val);
            if (p.val < currentNode.val && q.val < currentNode.val) {
                System.out.println(currentNode.val + " is greater than both "+ p.val + " & "+q.val);
                // both p,q less then currnode, then its left side
                currentNode = currentNode.left;
            } else if (p.val > currentNode.val && q.val > currentNode.val) {
                System.out.println(currentNode.val + " is less than both "+ p.val + " & "+q.val);
                
                // both p,q greater then currnode, then its right side
                currentNode = currentNode.right;
            
            } else {
            System.out.println(currentNode.val + " is greater than "+ p.val + " & less than "+q.val);
            System.out.println("breaking and returning "+currentNode.val);    
            break;
            }
        }
        return  currentNode;
    }

}
